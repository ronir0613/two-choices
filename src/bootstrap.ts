const characterTest = new URLSearchParams(location.search).get('character-test');
if (characterTest === 'claudia') {
  document.title = 'Claudia · Character Test';
  document.body.innerHTML = '<div id="status" role="status" aria-live="polite">Waiting to load Claudia…</div><div id="error" role="alert" hidden></div><label id="wire"><input type="checkbox"> Wireframe</label><label id="skeleton"><input type="checkbox"> Skeleton</label>';
  void import('./claudia-preview');
} else {
  document.body.innerHTML = '<div id="scene" aria-hidden="true"></div><main id="app" aria-live="polite"></main>';
  void import('./main');
}
