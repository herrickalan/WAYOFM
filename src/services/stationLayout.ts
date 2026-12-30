// Run in the main WebView document only. Keep show headings and pagination.
export const stationLayout = `
(function () {
  if (!/^https:\\/\\/(www\\.)?wayofm\\.org$/.test(location.origin)) return;
  function apply() {
    if (!document.documentElement || document.getElementById('wayo-app-layout')) return;
    var style = document.createElement('style');
    style.id = 'wayo-app-layout';
    style.textContent = 'body > .site-header, body > .site-footer, body > #wayoPlayer {display:none!important} body {padding-bottom:0!important}';
    (document.head || document.documentElement).appendChild(style);
  }
  apply();
  document.addEventListener('DOMContentLoaded', apply, {once: true});
})();
true;`;
