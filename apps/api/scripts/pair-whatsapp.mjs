import makeWASocket, { DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const args = process.argv.slice(2);
const logger = pino({ level: 'silent' });

function option(name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function phoneDigits(value) {
  if (typeof value !== 'string') return undefined;
  const separator = value.indexOf('@');
  if (separator >= 0) {
    if (value.slice(separator + 1) !== 's.whatsapp.net') return undefined;
    const localPart = value.slice(0, separator).split(':')[0];
    const digits = localPart.replace(/\D/g, '');
    return /^\d{8,15}$/.test(digits) ? digits : undefined;
  }
  const digits = value.replace(/\D/g, '');
  return /^\d{8,15}$/.test(digits) ? digits : undefined;
}

function maskedNumber(digits) {
  return '+' + digits.slice(0, 3) + '***' + digits.slice(-2);
}

const mode = option('--mode') ?? 'qr';
const phone = option('--phone')?.replace(/\D/g, '');
const expectedNumber = process.env.MASTER_BOT_WHATSAPP_NUMBER;
const expectedDigits = expectedNumber?.replace(/\D/g, '');
const authDirectory = path.resolve(process.cwd(), option('--auth-dir') ?? 'auth-state/master-bot');

if (process.env.NODE_ENV === 'production') {
  process.stderr.write('[ERROR] The local pairing harness is disabled in production.\n');
  process.exit(2);
}
if (!expectedNumber || !/^\+[1-9]\d{7,14}$/.test(expectedNumber)) {
  process.stderr.write(
    '[ERROR] Set MASTER_BOT_WHATSAPP_NUMBER in the local .env file to the dedicated test account.\n',
  );
  process.exit(2);
}
if (!['qr', 'code'].includes(mode)) {
  process.stderr.write('Mode must be either qr or code.\n');
  process.exit(2);
}
if (mode === 'code' && (!phone || !/^\d{8,15}$/.test(phone))) {
  process.stderr.write('Pairing-code mode requires --phone with country code, digits only.\n');
  process.exit(2);
}
if (mode === 'code' && phone !== expectedDigits) {
  process.stderr.write('[ERROR] --phone does not match MASTER_BOT_WHATSAPP_NUMBER from .env.\n');
  process.exit(2);
}

await mkdir(authDirectory, { recursive: true });

let activeSocket;
let shuttingDown = false;
let reconnectTimer;
let pairingCodeRequested = false;
let connectionAttempt = 0;
let completionReported = false;
let credentialSaveQueue = Promise.resolve();

function info(message) {
  process.stdout.write('[INFO] ' + message + '\n');
}
function success(message) {
  process.stdout.write('[OK]   ' + message + '\n');
}
function warn(message) {
  process.stderr.write('[WARN] ' + message + '\n');
}

// Serialize writes because creds.update can fire repeatedly while the socket is
// connecting. A final validation must wait for every earlier write to finish.
function persistCredentials(saveCreds) {
  const nextWrite = credentialSaveQueue.catch(() => undefined).then(() => saveCreds());
  credentialSaveQueue = nextWrite;
  return nextWrite;
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  activeSocket?.end(undefined);
  process.stdout.write('\nMaster Bot pairing process stopped. Local auth state was retained.\n');
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

async function connect() {
  if (shuttingDown) return;
  connectionAttempt += 1;

  const { state, saveCreds } = await useMultiFileAuthState(authDirectory);
  const socket = makeWASocket({
    auth: state,
    logger,
    printQRInTerminal: false,
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  activeSocket = socket;
  socket.ev.on('creds.update', () => {
    void persistCredentials(saveCreds).catch(() => {
      warn('Credential update could not be written to local auth storage. Pairing will not be marked complete.');
    });
  });

  socket.ev.on('connection.update', async (update) => {
    if (update.qr && mode === 'qr') {
      info('Scan the QR code with WhatsApp Business > Linked devices > Link a device.');
      qrcode.generate(update.qr, { small: true });
    }

    if (mode === 'code' && !pairingCodeRequested && !state.creds.registered) {
      pairingCodeRequested = true;
      try {
        const code = await socket.requestPairingCode(phone);
        process.stdout.write('\nPairing code: ');
        process.stdout.write(code.match(/.{1,4}/g)?.join('-') ?? code);
        process.stdout.write('\nEnter it in WhatsApp Business > Linked devices > Link with phone number instead.\n');
      } catch {
        pairingCodeRequested = false;
        process.stderr.write('[ERROR] Could not request a pairing code. Check the phone number and retry.\n');
      }
    }

    if (update.connection === 'connecting' && connectionAttempt === 1) info('Connecting to WhatsApp...');

    if (update.connection === 'open' && !completionReported) {
      const connectedDigits = phoneDigits(socket.user?.phoneNumber) ?? phoneDigits(socket.user?.id);
      if (!connectedDigits || connectedDigits !== expectedDigits) {
        process.stderr.write(
          '[ERROR] Connected WhatsApp identity could not be verified against MASTER_BOT_WHATSAPP_NUMBER. Disconnecting.\n',
        );
        process.exitCode = 1;
        shutdown();
        return;
      }

      try {
        // QR-linked sessions can have registered=false. For QR pairing, the
        // authenticated device identity (creds.me) is the persisted-session signal.
        await persistCredentials(saveCreds);
        await credentialSaveQueue;
        const persistedCreds = JSON.parse(await readFile(path.join(authDirectory, 'creds.json'), 'utf8'));
        if (!state.creds.me || !persistedCreds.me) {
          process.stderr.write(
            '[ERROR] WhatsApp socket opened, but the linked-device identity was not persisted. ' +
              'Do not start the API; preserve the auth state for diagnosis.\n',
          );
          process.exitCode = 1;
          shutdown();
          return;
        }
      } catch {
        process.stderr.write(
          '[ERROR] WhatsApp connected, but credential persistence failed. Do not start the API. Check local disk permissions and available space.\n',
        );
        process.exitCode = 1;
        shutdown();
        return;
      }

      completionReported = true;
      process.stdout.write('\n========================================\n');
      process.stdout.write('           BOT CLOUD — MASTER BOT\n');
      process.stdout.write('========================================\n');
      success('Master Bot is ONLINE.');
      success('Connected account matches configured test number: ' + maskedNumber(connectedDigits));
      success('Persisted linked-device credentials are ready for API migration.');
      process.stdout.write('Session  : Saved locally; API will migrate it to encrypted database storage\n');
      process.stdout.write('Status   : CONNECTED\n\n');
      process.stdout.write('Keep this process open until pairing is complete. Press CTRL+C to stop.\n');
      process.stdout.write('========================================\n');
    }

    if (update.connection === 'close') {
      if (shuttingDown || reconnectTimer) return;
      const statusCode = update.lastDisconnect?.error?.output?.statusCode;

      if (
        statusCode === DisconnectReason.loggedOut ||
        statusCode === DisconnectReason.badSession ||
        statusCode === DisconnectReason.connectionReplaced
      ) {
        process.stderr.write(
          statusCode === DisconnectReason.loggedOut
            ? '[ERROR] WhatsApp session logged out. Pair the test device again.\n'
            : statusCode === DisconnectReason.badSession
              ? '[ERROR] WhatsApp rejected the auth state as a bad session. Preserve it for diagnosis; do not retry automatically.\n'
              : '[ERROR] This WhatsApp session was replaced by another connection. Stopping to avoid competing sessions.\n',
        );
        process.exitCode = 1;
        shutdown();
        return;
      }

      const isRestartRequired = statusCode === DisconnectReason.restartRequired;
      if (isRestartRequired) {
        info('WhatsApp requested a socket restart after linking. Flushing credential updates before reconnecting...');
      } else {
        warn('Connection lost. Reconnecting in 5 seconds...');
      }

      reconnectTimer = setTimeout(
        () => {
          reconnectTimer = undefined;
          void (async () => {
            try {
              // Baileys may mutate the live auth state during the pairing handshake.
              // Flush queued writes before a replacement socket reads the auth files.
              await credentialSaveQueue;
              info('Reconnecting to WhatsApp...');
              await connect();
            } catch {
              process.stderr.write(
                '[ERROR] Reconnect failed. Preserve the auth state and inspect the sanitized connection diagnostics.\n',
              );
            }
          })();
        },
        isRestartRequired ? 500 : 5_000,
      );
    }
  });
}

process.stdout.write('========================================\n');
process.stdout.write('           BOT CLOUD — MASTER BOT\n');
process.stdout.write('========================================\n');
info('Pairing method: ' + (mode === 'qr' ? 'QR Code' : 'Pairing Code'));
info('Expected test account: ' + maskedNumber(expectedDigits));
info('Starting WhatsApp connection...');
process.stdout.write('Press CTRL+C to stop.\n\n');

await connect();
