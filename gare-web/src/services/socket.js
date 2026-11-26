import { io } from 'socket.io-client';

// Connexion temps réel au Service Gare (par l'API Gateway)
const socket = io({ path: '/gare/socket.io', autoConnect: false, transports: ['websocket', 'polling'] });

export const MUNICIPALITY_ID = 'mun-fianar';

// Plusieurs composants peuvent utiliser le socket : on compte les abonnés.
let abonnes = 0;
export function connecter(municipalityId = MUNICIPALITY_ID, citizenId = null) {
  abonnes += 1;
  if (!socket.connected) socket.connect();
  const rejoindre = () => {
    socket.emit('rejoindre', municipalityId);
    if (citizenId) socket.emit('rejoindre-citoyen', citizenId);
  };
  rejoindre();
  socket.on('connect', rejoindre);
  return () => {
    socket.off('connect', rejoindre);
    abonnes -= 1;
    if (abonnes <= 0) socket.disconnect();
  };
}

export default socket;
