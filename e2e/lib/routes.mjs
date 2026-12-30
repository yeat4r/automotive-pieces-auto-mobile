const SHOP = process.env.SHOP_URL ?? 'http://localhost:3000';

/**
 * Every screen a shopper can open, with the local shop's own car and parts in
 * the addresses: one part that fits it, and one that does not.
 */
export async function shopperRoutes() {
  const engine = (await (await fetch(`${SHOP}/api/v1/vehicles/engines?make=bmw&model=serie-1-e87`)).json()).data[0].id;
  const fits = (await (await fetch(`${SHOP}/api/v1/catalogue/products?engine=${engine}&fits=1`)).json()).data.products[0].slug;
  const all = (await (await fetch(`${SHOP}/api/v1/catalogue/products?family=filtres&engine=${engine}`)).json()).data.products;
  const misfit = all.find((p) => p.fitment === 'DOES_NOT_FIT')?.slug ?? fits;
  const routes = [
    '/', '/catalogue', '/garage', '/panier', '/compte',
    '/recherche', '/recherche?q=filtre', '/recherche?q=vidange', '/recherche?q=xkqzw', '/recherche?mode=reference',
    '/recherche?family=freinage&familyName=Freinage', '/recherche?family=freinage&familyName=Freinage&q=filtre', '/travaux/vidange',
    '/famille/freinage', '/famille/filtres', '/marque/bosch',
    `/produit/${fits}`, `/produit/${misfit}`, '/pieces-compatibles',
    '/garage/ajouter', '/garage/ajouter/bmw', '/garage/vin', '/garage/vehicules', `/garage/vehicule/${engine}`, '/trouver',
    '/compte/commandes', '/compte/parametres', '/compte/apparence', '/compte/adresses', '/compte/widgets', '/compte/retrouver', '/compte/connexion', '/bienvenue',
    '/aide', '/garanties', '/commande/livraison', '/demande', '/demande?photo=1', '/compte/questions',
  ];
  return { engine, fits, misfit, routes };
}
