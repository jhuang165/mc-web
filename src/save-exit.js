// Keep the current world and its unsaved columns resident until the final
// transaction commits. The same screen owns retry, backup and cancellation.
export function saveExitScreen({ retry, backup, back, failed = false }) {
  let busy = !failed;
  return {
    id: "save-exit",
    escape() { if (!busy) back(); },
    init(g, width, height) {
      const x = Math.floor(width / 2), y = Math.floor(height / 2);
      if (!failed) {
        g.text("Saving world...", x, y - 5, { center: true });
        return;
      }
      g.text("World could not be saved", x, y - 70, { center: true });
      g.text("Your changes are still open.", x, y - 48, { center: true });
      g.text("Free up storage or download a backup.", x, y - 36, { center: true });
      const buttons = [];
      const button = (dy, label, action) => buttons.push(g.button(
        { x: x - 100, y: y + dy, w: 200, h: 20 }, label, action, { enabled: !busy }
      ));
      button(-12, "Retry Save and Quit", retry);
      button(12, "Download Backup", async () => {
        if (busy) return;
        busy = true;
        buttons.forEach(b => b.enable(false));
        try { await backup(); }
        finally { busy = false; g.build(); }
      });
      button(36, "Return to Game Menu", back);
    },
  };
}
