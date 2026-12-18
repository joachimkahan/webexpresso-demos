/* Site de démonstration WebExpresso : aucun envoi réseau. Un formulaire valide affiche un message au lieu de partir. */
(function () {
  var TEXTE = "Ceci est un site de démonstration : aucun message n'est envoyé.";
  function message(form) {
    var zone = form.parentNode.querySelector('.demo-envoi');
    if (!zone) {
      zone = document.createElement('p');
      zone.className = 'demo-envoi';
      zone.setAttribute('role', 'status');
      zone.setAttribute('tabindex', '-1');
      form.insertAdjacentElement('afterend', zone);
    }
    zone.textContent = TEXTE;
    zone.hidden = false;
    zone.focus({ preventScroll: false });
  }
  window.WX_DEMO_ENVOI = message;
  // Filet de sécurité : un envoi que personne n'a retenu (formulaire valide) est bloqué ici.
  document.addEventListener('submit', function (e) {
    if (e.defaultPrevented) return;
    e.preventDefault();
    message(e.target);
  });
})();
