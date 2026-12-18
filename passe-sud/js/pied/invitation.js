/* Pied de page, version footer-invitation (LOT-154) : le seul rôle du script est de poser sur le numéro son libellé d'appel
   (ui.piedAppelerNumero, avec {numero}) ; sans script, le lien tel: reste lisible par son texte. Le collage, la remontée de la photo
   et l'apparition se font en CSS. */
export function init(pied) {
  pied.querySelectorAll('.inv-numero[data-appel]').forEach((a) => {
    const modele = a.getAttribute('data-appel');
    if (modele) a.setAttribute('aria-label', modele.replace('{numero}', a.textContent.trim()));
  });
}
