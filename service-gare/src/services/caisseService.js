const { transaction } = require('../config/db');
const caisse = require('../repositories/caisseRepository');
const { ErreurMetier } = require('../utils/erreurs');
const { gareDe, exigerGare, verifierGare } = require('../utils/perimetre');

// Ouverture de la session de caisse (US16, RG13)
async function ouvrir(d, u) {
  const idCooperative = u.cooperativeId || d.idCooperative;
  if (!idCooperative) throw new ErreurMetier('Coopérative du guichet inconnue');
  const idGare = exigerGare(u) || Number(d.idGare);
  if (!idGare) throw new ErreurMetier('Gare du guichet inconnue');
  if (Number(d.fondInitial) < 0) throw new ErreurMetier('Le fond de caisse ne peut pas être négatif');
  try {
    return await caisse.ouvrir({ userId: u.userId, idGare, idCooperative, fondInitial: Number(d.fondInitial) || 0 });
  } catch (err) {
    if (err.code === '23505') throw new ErreurMetier('Vous avez déjà une session de caisse ouverte', 409); // RG13
    throw err;
  }
}

async function etat(session) {
  const total = await caisse.totalOperations(session.id_session);
  return {
    ...session,
    total_operations: total,
    montant_theorique_courant: Number(session.fond_initial) + Number(total),
    resume: await caisse.resumeOperations(session.id_session),
    operations: await caisse.operations(session.id_session),
  };
}

async function sessionCourante(u) {
  const s = await caisse.sessionOuverte(u.userId);
  return s ? etat(s) : null;
}

// Clôture (US16, RG14) : écart = montant déclaré − montant théorique
async function cloturer(d, u) {
  const montantDeclare = Number(d.montantDeclare);
  if (!Number.isFinite(montantDeclare) || montantDeclare < 0) {
    throw new ErreurMetier('Saisissez le montant compté dans la caisse');
  }
  const session = await transaction(async (db) => {
    const s = await caisse.sessionOuverte(u.userId, db);
    if (!s) throw new ErreurMetier('Aucune session de caisse ouverte');
    await db.query('SELECT 1 FROM session_caisse WHERE id_session = $1 FOR UPDATE', [s.id_session]);
    const total = await caisse.totalOperations(s.id_session, db);
    const theorique = Number(s.fond_initial) + Number(total);
    const ecart = Math.round((montantDeclare - theorique) * 100) / 100;
    if (ecart !== 0 && !String(d.justification || '').trim()) {
      throw new ErreurMetier('Un écart de caisse doit être justifié');
    }
    return caisse.cloturer({
      idSession: s.id_session, theorique, declare: montantDeclare, ecart, justification: d.justification,
    }, db);
  });
  return etat(session);
}

async function detailSession(idSession, u) {
  const s = await caisse.trouver(idSession);
  if (!s) throw new ErreurMetier('Session introuvable', 404);
  if (u.role === 'guichetier' && s.user_id !== u.userId) throw new ErreurMetier('Session introuvable', 404);
  if (u.role === 'cooperative' && s.id_cooperative !== u.cooperativeId) throw new ErreurMetier('Session introuvable', 404);
  verifierGare(u, s.id_gare, 'Cette session');
  return etat(s);
}

module.exports = {
  ouvrir,
  sessionCourante,
  cloturer,
  detailSession,
  sessions: (u, q) => caisse.sessions({
    idGare: gareDe(u, q.gare),
    idCooperative: u.role === 'cooperative' ? u.cooperativeId : q.idCooperative,
    userId: u.role === 'guichetier' ? u.userId : q.userId,
    du: q.du,
    au: q.au,
  }),
};
