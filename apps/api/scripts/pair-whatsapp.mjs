import makeWASocket, { DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const args = process.argv.slice(2);
const debug = process.env.DEBUG === '1';
const logger = pino({ level: debug ? 'debug' : 'silent' });

function option(name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

const mode = option('--mode') ?? 'qr';
const phone = option('--phone')?.replace(/\D/g, '');
const authDirectory = path.resolve(process.cwd(), option('--auth-dir') ?? 'auth-state/master-bot');

if (!['qr', 'code'].includes(mode)) {
  process.stderr.write('Mode must be either qr or code.\n');
  process.exit(2);
}

if (mode === 'code' && (!phone || !/^\d{8,15}$/.test(phone))) {
  process.stderr.write('Pairing-code mode requires --phone with country code, digits only (example: 6281234567890).\n');
  process.exit(2);
}

await mkdir(authDirectory, { recursive: true });

let activeSocket;
let shuttingDown = false;
let reconnectTimer;
let pairingCodeRequested = false;
let connectionAttempt = 0;

function info(message) {
  process.stdout.write(`[INFO] ${message}\n`);
}

function success(message) {
  process.stdout.write(`[OK]   ${message}\n`);
}

function warn(message) {
  process.stderr.write(`[WARN] ${message}\n`);
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  activeSocket?.end(undefined);
  process.stdout.write('\nMaster Bot stopped. Local session was retained.\n');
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
  socket.ev.on('creds.update', saveCreds);

  socket.ev.on('connection.update', async (update) => {
    if (update.qr && mode === 'qr') {
      info('Scan the QR code with WhatsApp > Linked devices > Link a device.');
      qrcode.generate(update.qr, { small: true });
    }

    if (mode === 'code' && !pairingCodeRequested && !state.creds.registered) {
      pairingCodeRequested = true;
      try {
        const code = await socket.requestPairingCode(phone);
        process.stdout.write('\nPairing code: ');
        process.stdout.write(code.match(/.{1,4}/g)?.join('-') ?? code);
        process.stdout.write('\nEnter it in WhatsApp > Linked devices > Link with phone number instead.\n');
      } catch {
        pairingCodeRequested = false;
        process.stderr.write('[ERROR] Could not request a pairing code. Check the phone number and retry.\n');
      }
    }

    if (update.connection === 'connecting' && connectionAttempt === 1) {
      info('Connecting to WhatsApp...');
    }

    if (update.connection === 'open') {
      const connectedId = socket.user?.id ?? 'unknown';
      process.stdout.write('\n========================================\n');
      process.stdout.write('           BOT CLOUD — MASTER BOT\n');
      process.stdout.write('========================================\n');
      success('Master Bot is ONLINE.');
      process.stdout.write(`WhatsApp : ${connectedId}\nSession  : Saved locally\nStatus   : CONNECTED\n\n`);
      process.stdout.write('Press CTRL+C to stop.\n========================================\n');
    }

    if (update.connection === 'close') {
      const statusCode = update.lastDisconnect?.error?.output?.statusCode;
      if (statusCode === DisconnectReason.loggedOut) {
        process.stderr.write('[ERROR] WhatsApp session logged out. Pair the device again to reconnect.\n');
        return;
      }

      warn('Connection lost. Reconnecting in 5 seconds...');
      if (!shuttingDown) {
        reconnectTimer = setTimeout(() => {
          info('Reconnecting to WhatsApp...');
          void connect().catch((error) => {
            process.stderr.write(`[ERROR] Reconnect failed: ${error.message}\n`);
          });
        }, 5_000);
      }
    }
  });
}

process.stdout.write('========================================\n');
process.stdout.write('           BOT CLOUD — MASTER BOT\n');
process.stdout.write('========================================\n');
info(`Pairing method: ${mode === 'qr' ? 'QR Code' : 'Pairing Code'}`);
info('Starting WhatsApp connection...');
if (debug) info('DEBUG mode enabled; detailed Baileys logs are visible.');
process.stdout.write('Press CTRL+C to stop.\n\n');

await connect();
