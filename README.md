# Rack Room — Online 8-Ball

A two-player browser pool game. No client install is required.

## Run on Replit (Chromebook-friendly)
1. Sign in at https://replit.com in Chrome.
2. Create a new Repl using the Node.js template.
3. Upload these project files (or import this ZIP if your Replit workspace offers ZIP import).
4. Press **Run**. Replit opens the web preview.
5. Use Replit's **Deploy** option to publish it. Choose an always-on web deployment that supports WebSockets.

Share the published URL with your friend. Both players open the same URL. One creates a room; the other enters its six-character code.

## Run locally
Requires Node.js 18+: `npm install` then `npm start`.

## Notes
- The server uses WebSockets; the deployment must support persistent WebSocket connections.
- The room creator is the simulation host. If the host disconnects, the room closes and players need to create a new room.
- This is a casual prototype, not a tournament-accurate rules engine. It includes turn switching, group assignment, scratches, and 8-ball win/loss handling.
