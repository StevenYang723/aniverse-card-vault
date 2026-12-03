(function () {
  var status = document.getElementById('startup-status');
  var retry = document.getElementById('startup-retry');
  if (!status || !retry) return;
  function failed() {
    if (!document.getElementById('startup-card')) return;
    status.textContent = '角色库未能载入。可以重新加载，或先查看下方的完整卡图。';
    retry.hidden = false;
  }
  retry.addEventListener('click', function (event) {
    event.preventDefault();
    window.location.reload();
  });
  window.addEventListener('error', function (event) {
    if (event.target === window || (event.target && event.target.tagName === 'SCRIPT')) failed();
  }, true);
  window.addEventListener('load', failed);
}());
