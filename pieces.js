(function (global) {
  const PIECE_LABELS = {
    p: "Pion",
    n: "Kuda",
    b: "Gajah",
    r: "Benteng",
    q: "Menteri",
    k: "Raja"
  };

  function palette(color) {
    if (color === "w") {
      return { fill: "#ffffff", stroke: "#1f242b", detail: "#1f242b" };
    }
    return { fill: "#23272e", stroke: "#111418", detail: "#e6e9ef" };
  }

  function buildPieceSvg(color, type) {
    const c = palette(color);
    const sw = 1.6;

    switch (type) {
      case "p":
        return (
          `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">` +
          `<circle cx="22.5" cy="13.5" r="4.8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>` +
          `<path d="M16.5 21 C16.5 18.2 19 17.5 22.5 17.5 C26 17.5 28.5 18.2 28.5 21 C28.5 23.2 26.8 24.4 25.5 25 L27.6 32.5 C30 33.4 31.8 35.2 32.2 38.2 L12.8 38.2 C13.2 35.2 15 33.4 17.4 32.5 L19.5 25 C18.2 24.4 16.5 23.2 16.5 21 Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>` +
          `<path d="M16.2 33.5 L28.8 33.5" stroke="${c.detail}" stroke-width="1.3" stroke-linecap="round"/>` +
          `</svg>`
        );

      case "r":
        return (
          `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">` +
          `<path d="M11 38.5 L34 38.5 L34 34.5 L30.5 32.2 L30.5 17.5 L33.8 14.5 L33.8 9.2 L29.2 9.2 L29.2 12.2 L25 12.2 L25 9.2 L20 9.2 L20 12.2 L15.8 12.2 L15.8 9.2 L11.2 9.2 L11.2 14.5 L14.5 17.5 L14.5 32.2 L11 34.5 Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>` +
          `<line x1="14.5" y1="17.5" x2="30.5" y2="17.5" stroke="${c.detail}" stroke-width="1.3"/>` +
          `<line x1="14.5" y1="32.2" x2="30.5" y2="32.2" stroke="${c.detail}" stroke-width="1.3"/>` +
          `<line x1="11.2" y1="14.5" x2="33.8" y2="14.5" stroke="${c.detail}" stroke-width="1.3"/>` +
          `</svg>`
        );

      case "n":
        return (
          `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">` +
          `<path d="M10.5 38.5 L34.5 38.5 L34.5 34.6 L32 32.2 C32.8 25.4 33 17.8 26.8 12.4 C24.5 10.4 22.8 9.2 21.8 8.2 L20.4 11.4 C17.8 12 15.2 14.2 13.4 17.6 L11.2 22.8 C10.6 24.4 11.4 26.2 13.1 26.7 C14.6 27.1 16.4 26.3 17.6 25 L20.4 22.5 C19.8 25.8 17.8 28.6 13.8 32.2 L10.5 34.6 Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>` +
          `<circle cx="17.5" cy="16.2" r="1.3" fill="${c.detail}"/>` +
          `<circle cx="13.2" cy="24.2" r="0.9" fill="${c.detail}"/>` +
          `<path d="M24.2 12.2 C28.2 16 29.8 21.4 29 30.8" fill="none" stroke="${c.detail}" stroke-width="1.2" stroke-linecap="round"/>` +
          `<line x1="12.5" y1="34.6" x2="32.5" y2="34.6" stroke="${c.detail}" stroke-width="1.2"/>` +
          `</svg>`
        );

      case "b":
        return (
          `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">` +
          `<circle cx="22.5" cy="9.2" r="2.4" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>` +
          `<path d="M22.5 11.8 C16.4 15.6 14.8 22.6 18.2 27.8 L26.8 27.8 C30.2 22.6 28.6 15.6 22.5 11.8 Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>` +
          `<path d="M16.5 29.8 L28.5 29.8 L26.8 32.4 L32.8 35.5 L32.8 38.5 L12.2 38.5 L12.2 35.5 L18.2 32.4 Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>` +
          `<line x1="20" y1="18.2" x2="25" y2="23.2" stroke="${c.detail}" stroke-width="1.4" stroke-linecap="round"/>` +
          `<line x1="25" y1="18.2" x2="20" y2="23.2" stroke="${c.detail}" stroke-width="1.4" stroke-linecap="round"/>` +
          `<line x1="15.5" y1="35.6" x2="29.5" y2="35.6" stroke="${c.detail}" stroke-width="1.2"/>` +
          `</svg>`
        );

      case "q":
        return (
          `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">` +
          `<path d="M10.5 38.5 L34.5 38.5 L34.5 34.4 L31.2 31.8 L35.2 15.5 L28.5 22.5 L29.2 11.8 L22.5 21.2 L15.8 11.8 L16.5 22.5 L9.8 15.5 L13.8 31.8 L10.5 34.4 Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>` +
          `<circle cx="9.2" cy="14" r="2.1" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>` +
          `<circle cx="15.5" cy="10.2" r="2.1" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>` +
          `<circle cx="22.5" cy="8.5" r="2.2" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>` +
          `<circle cx="29.5" cy="10.2" r="2.1" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>` +
          `<circle cx="35.8" cy="14" r="2.1" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>` +
          `<line x1="13.8" y1="31.8" x2="31.2" y2="31.8" stroke="${c.detail}" stroke-width="1.3"/>` +
          `<line x1="12" y1="34.9" x2="33" y2="34.9" stroke="${c.detail}" stroke-width="1.2"/>` +
          `</svg>`
        );

      case "k":
        return (
          `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">` +
          `<path d="M22.5 6 L22.5 13.8 M18.8 9.6 L26.2 9.6" stroke="${color === "w" ? c.stroke : c.detail}" stroke-width="2.2" stroke-linecap="round"/>` +
          `<path d="M12.5 38.5 L32.5 38.5 L32.5 34.8 L29.6 32 C31.8 28.4 34.5 23.2 34.5 19.6 C34.5 15.2 30.8 13.2 26.8 14.8 C24.8 15.6 23.4 17 22.5 18.6 C21.6 17 20.2 15.6 18.2 14.8 C14.2 13.2 10.5 15.2 10.5 19.6 C10.5 23.2 13.2 28.4 15.4 32 L12.5 34.8 Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>` +
          `<line x1="22.5" y1="18.6" x2="22.5" y2="31.8" stroke="${c.detail}" stroke-width="1.3"/>` +
          `<line x1="15.4" y1="32" x2="29.6" y2="32" stroke="${c.detail}" stroke-width="1.3"/>` +
          `<line x1="13.5" y1="35.1" x2="31.5" y2="35.1" stroke="${c.detail}" stroke-width="1.2"/>` +
          `</svg>`
        );

      default:
        return "";
    }
  }

  function buildQualityIcon(kind) {
    if (kind === "best") {
      return (
        `<svg width="12" height="12" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        `<polygon points="8,1 10.2,5.6 15.2,6.2 11.5,9.7 12.5,14.7 8,12.2 3.5,14.7 4.5,9.7 0.8,6.2 5.8,5.6" fill="currentColor"></polygon>` +
        `</svg>`
      );
    }
    if (kind === "good") {
      return (
        `<svg width="12" height="12" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        `<path d="M2.5 8.5 L6.2 12.2 L13.5 4.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path>` +
        `</svg>`
      );
    }
    return "";
  }

  global.ChessPieces = {
    LABELS: PIECE_LABELS,
    svg: buildPieceSvg,
    qualityIcon: buildQualityIcon
  };
})(window);
