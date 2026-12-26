import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const args = process.argv.slice(2);

function option(name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

const mode = option('--mode') ?? 'qr';
const phone = option('--phone')?.replace(/\D/g, '');
const authDirectory = path.resolve(
  process.cwd(),
  option('--auth-dir') ?? 'auth-state/master-bot',
);

if (!['qr', 'code'].includes(mode)) {
  process.stderr.write('Mode must be either qr or code.\n');
  process.exit(2);
}

if (mode === 'code' && (!phone || !/^\d{8,15}$/.test(phone))) {
  process.stderr.write(
    'Pairing-code mode requires --phone with country code, digits only (example: 6281234567890).\n',
  );
  process.exit(2);
}

await mkdir(authDirectory, { recursive: true });

let activeSocket;
let shuttingDown = false;
let reconnectTimer;
let pairingCodeRequested = false;

function shutdown() {
  if (shuttingDown) return;

  shuttingDown = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  activeSocket?.end(undefined);
  process.stdout.write('\nMaster Bot pairing test stopped. Local auth state was retained.\n');
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

async function connect() {
  if (shuttingDown) return;

  const { state, saveCreds } = await useMultiFileAuthState(authDirectory);
  const socket = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  activeSocket = socket;
  socket.ev.on('creds.update', saveCreds);

  socket.ev.on('connection.update', async (update) => {
    if (update.qr && mode === 'qr') {
      process.stdout.write(
        '\nScan this QR using WhatsApp > Linked devices > Link a device:\n',
      );
      qrcode.generate(update.qr, { small: true });
    }

    if (mode === 'code' && !pairingCodeRequested && !state.creds.registered) {
      pairingCodeRequested = true;

      try {
        const code = await socket.requestPairingCode(phone);
        process.stdout.write('\nWhatsApp pairing code: ');
        process.stdout.write(code.match(/.{1,4}/g)?.join('-') ?? code);
        process.stdout.write(
          '\nEnter it in WhatsApp > Linked devices > Link with phone number instead.\n',
        );
      } catch {
        pairingCodeRequested = false;
        process.stderr.write(
          'Could not request a pairing code. Check the phone number and retry.\n',
        );
      }
    }

    if (update.connection === 'connecting') {
      process.stdout.write('Connecting to WhatsApp...\n');
    }

    if (update.connection === 'open') {
      const connectedId = socket.user?.id ?? 'unknown';
      process.stdout.write('\nMASTER BOT CONNECTED successfully.\n');
      process.stdout.write('WhatsApp identity: ' + connectedId + '\n');
      process.stdout.write('Auth state directory: ' + authDirectory + '\n');
      process.stdout.write('Keep this process running to keep the test session active.\n');
    }

    if (update.connection === 'close') {
      const statusCode = update.lastDisconnect?.error?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;

      const disconnectMessage = loggedOut
        ? 'WhatsApp session logged out. Remove the local auth state only if you intend to pair again.\n'
        : 'WhatsApp connection closed. Reconnecting in 5 seconds...\n';
      process.stderr.write(disconnectMessage);

      if (!loggedOut && !shuttingDown) {
        reconnectTimer = setTimeout(() => {
          void connect();
        }, 5_000);
      }
    }
  });
}

process.stdout.write('Bot Cloud — Master Bot WhatsApp pairing test\n');
process.stdout.write('Method: ' + (mode === 'qr' ? 'QR Code' : 'Pairing Code') + '\n');
process.stdout.write('Local auth state: ' + authDirectory + '\n');
process.stdout.write('This is a local test harness. Do not share the auth-state folder.\n');

await connect();
