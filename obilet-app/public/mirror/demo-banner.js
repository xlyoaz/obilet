/* Sabit demo şeridi – her sayfada görünür. Kaldırılamaz. */
(function () {
  if (window.__demoBannerAdded) return;
  window.__demoBannerAdded = true;

  function mount() {
    if (document.getElementById("demo-disclaimer-strip")) return;
    var bar = document.createElement("div");
    bar.id = "demo-disclaimer-strip";
    bar.setAttribute("data-testid", "demo-disclaimer-strip");
    bar.textContent = "DEMO – obilet ile bağlantısı yoktur. Gerçek bilet satışı veya ödeme yapılmaz.";
    bar.style.cssText = [
      "position:fixed",
      "left:0",
      "right:0",
      "bottom:0",
      "z-index:2147483647",
      "background:#111827",
      "color:#fff",
      "font-size:12px",
      "line-height:1.2",
      "font-family:Arial,Helvetica,sans-serif",
      "text-align:center",
      "padding:6px 12px",
      "letter-spacing:.2px",
      "box-shadow:0 -1px 6px rgba(0,0,0,.25)",
      "pointer-events:none"
    ].join(";");
    document.body.appendChild(bar);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
