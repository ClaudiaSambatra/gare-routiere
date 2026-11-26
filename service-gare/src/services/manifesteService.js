// Manifeste d'un départ (US10, RG19) : billets payés ou embarqués et colis chargés.
const PDFDocument = require('pdfkit');
const { pool } = require('../config/db');
const departs = require('../repositories/departRepository');
const colisRepo = require('../repositories/colisRepository');
const flotte = require('../clients/serviceFlotte');
const { ErreurMetier } = require('../utils/erreurs');

async function construire(idDepart, u) {
  const depart = await departs.trouver(idDepart);
  if (!depart) throw new ErreurMetier('Départ introuvable', 404);
  const { rows: passagers } = await pool.query(
    `SELECT b.num_billet, b.num_place, b.statut_billet, v.nom, v.prenom, v.telephone, v.num_cin
       FROM billet b JOIN voyageur v ON v.id_voyageur = b.id_voyageur
      WHERE b.id_depart = $1 AND b.statut_billet IN ('paye','embarque')
      ORDER BY b.num_place`, [idDepart],
  );
  const colis = await colisRepo.chargesSurDepart(idDepart);
  let affectation = null;
  try {
    affectation = await flotte.getAffectation(depart.id_affectation, u);
  } catch { /* le manifeste reste utilisable sans le nom du chauffeur */ }
  return { depart, affectation, passagers, colis, genere_le: new Date() };
}

const dateFr = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
const ar = (n) => `${Number(n).toLocaleString('fr-FR')} Ar`;

function enPdf(m, flux) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  doc.pipe(flux);

  doc.fontSize(9).fillColor('#555')
    .text(`COMMUNE URBAINE DE FIANARANTSOA – ${m.depart.nom_gare.toUpperCase()}`, { align: 'center' });
  doc.moveDown(0.5).fontSize(16).fillColor('#000').text('MANIFESTE DES PASSAGERS ET DES COLIS', { align: 'center' });
  doc.moveDown();

  const info = [
    ['Départ n°', String(m.depart.id_depart)],
    ['Gare', m.depart.nom_gare],
    ['Destination', m.depart.destination],
    ['Véhicule', `${m.depart.immatriculation}${m.affectation ? ` (${m.affectation.marque})` : ''}`],
    ['Chauffeur', m.affectation ? `${m.affectation.chauffeur} – ${m.affectation.telephone_chauffeur}` : '—'],
    ['Quai', `${m.depart.code_quai} – ${m.depart.libelle_quai}`],
    ['Heure prévue', dateFr(m.depart.date_heure_prevue)],
    ['Places', `${m.passagers.length} passager(s) / ${m.depart.nb_places} places`],
  ];
  doc.fontSize(10);
  info.forEach(([k, v]) => doc.font('Helvetica-Bold').text(`${k} : `, { continued: true }).font('Helvetica').text(v));
  doc.moveDown();

  const tableau = (titre, colonnes, lignes) => {
    doc.font('Helvetica-Bold').fontSize(12).text(titre);
    doc.moveDown(0.3).fontSize(9);
    const x0 = doc.page.margins.left;
    const ligne = (valeurs, gras) => {
      if (doc.y > doc.page.height - 80) doc.addPage();
      const y = doc.y;
      let x = x0;
      doc.font(gras ? 'Helvetica-Bold' : 'Helvetica');
      valeurs.forEach((v, i) => {
        doc.text(String(v ?? ''), x, y, { width: colonnes[i].largeur - 4 });
        x += colonnes[i].largeur;
      });
      doc.moveTo(x0, doc.y + 2).lineTo(x, doc.y + 2).strokeColor('#ccc').stroke();
      doc.y += 5;
    };
    ligne(colonnes.map((c) => c.titre), true);
    if (!lignes.length) doc.font('Helvetica-Oblique').text('Aucun', x0);
    lignes.forEach((l) => ligne(l));
    doc.x = x0;
    doc.moveDown();
  };

  tableau('Passagers', [
    { titre: 'Place', largeur: 40 }, { titre: 'Nom et prénoms', largeur: 160 }, { titre: 'Téléphone', largeur: 90 },
    { titre: 'CIN', largeur: 90 }, { titre: 'Billet', largeur: 100 }, { titre: 'Embarqué', largeur: 55 },
  ], m.passagers.map((p) => [
    p.num_place, `${p.nom} ${p.prenom || ''}`.trim(), p.telephone, p.num_cin || '—', p.num_billet,
    p.statut_billet === 'embarque' ? 'Oui' : '',
  ]));

  tableau('Colis', [
    { titre: 'Code', largeur: 85 }, { titre: 'Expéditeur', largeur: 120 }, { titre: 'Destinataire', largeur: 120 },
    { titre: 'Tél. destinataire', largeur: 90 }, { titre: 'Poids', largeur: 50 }, { titre: 'Prix', largeur: 70 },
  ], m.colis.map((c) => [
    c.code_suivi, c.expediteur_nom, c.destinataire_nom, c.destinataire_tel, `${c.poids_kg} kg`, ar(c.prix),
  ]));

  doc.moveDown(2).font('Helvetica').fontSize(10);
  const y = doc.y;
  doc.text('Le guichetier', 60, y);
  doc.text('Le chauffeur', 250, y);
  doc.text('L\'agent de quai', 430, y);
  doc.moveDown(4).fontSize(8).fillColor('#777')
    .text(`Document généré le ${dateFr(m.genere_le)} par I-Dia (Service Gare).`, 40, doc.y, { align: 'center' });
  doc.end();
}

module.exports = { construire, enPdf };
