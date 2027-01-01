/* global test, expect */
import { complaints, open, who, words } from './phone';

/**
 * Every page opens on an iPhone, with what it is there to show, and the app
 * complains of nothing on the way — neither the page for a crash nor a line
 * in red. The words are the proof that the shop's answer arrived: a page that
 * says "Pas de connexion" opens perfectly well.
 */
const PAGES = [
  ['/', 'Parcourir par famille'],
  ['/catalogue', 'Refroidissement moteur'],
  ['/garage', 'Pièces compatibles'],
  ['/panier', 'Votre panier est vide'],
  ['/compte', 'Connexion et sécurité'],
  ['/recherche', 'Catégories'],
  ['/recherche?q=filtre', 'Compatibles'],
  ['/recherche?q=vidange', 'Faire la vidange'],
  ['/recherche?family=freinage&familyName=Freinage', 'Disque de frein'],
  ['/travaux/vidange', 'Cochez ce qu’il vous faut'],
  ['/famille/freinage', 'Nos produits'],
  ['/marque/bosch', 'Sonde lambda BOSCH'],
  [`/produit/${who.part.slug}`, 'Compatible avec votre BMW Série 1'],
  ['/pieces-compatibles', 'pièces confirmées'],
  ['/garage/ajouter', 'Quelle est la marque'],
  ['/garage/ajouter/bmw', 'Choisissez le modèle'],
  ['/garage/vin', 'Identifier mon véhicule'],
  ['/garage/vehicules', 'Véhicule principal'],
  [`/garage/vehicule/${who.car.engineId}`, 'Fiche technique'],
  ['/trouver', 'Partez de ce que vous savez'],
  [`/commande/confirmation/${who.coming}`, 'Votre commande est enregistrée'],
  ['/compte/commandes', `N° ${who.coming}`],
  ['/compte/apparence', 'Sombre'],
  ['/compte/adresses', 'Nouvelle adresse'],
  ['/compte/widgets', 'Raccourcis'],
  ['/compte/retrouver', 'suffisent'],
  ['/compte/connexion', 'Recevoir un code par SMS'],
  ['/compte/profil', 'Coordonnées'],
  ['/compte/securite', 'Pour vous connecter'],
  ['/compte/questions', 'Poser une question'],
  ['/compte/supprimer', 'Sont supprimés'],
  [`/suivi/${who.coming}`, 'Arrivée estimée'],
  [`/suivi/${who.delivered}`, 'Livrée'],
  [`/retour/${who.delivered}`, 'Que se passe-t-il'],
  ['/aide', 'Infos pratiques'],
  ['/garanties', 'Une pièce montée n’est plus reprise'],
  ['/une-page-disparue', 'Cette page n’existe plus'],
  ['/demande', 'Envoyer à la boutique'],
  ['/gestion', 'Aujourd'],
  ['/gestion/commandes', 'Afficher plus'],
  [`/gestion/commandes/${who.comingId}`, 'Choisir un autre statut'],
  ['/gestion/stock', 'En rupture'],
  [`/gestion/stock/${who.part.id}`, 'Compté en rayon'],
  ['/gestion/familles', 'Changer la photo'],
  ['/gestion/boutique', 'Nom de la boutique'],
  ['/gestion/messages', 'À traiter'],
  ['/gestion/retours', 'Acceptées'],
];

test.each(PAGES)('%s', async (page, shows) => {
  await open(page);
  expect(words()).not.toContain('Un problème est survenu');
  expect(words()).toContain(shows);
  expect(complaints).toEqual([]);
});
