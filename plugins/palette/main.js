const LINE = /^\s*(#[0-9a-f]{3,8}|(?:rgb|hsl|oklch|lab|lch)a?\([^)]*\))\s*[,:-]?\s*(.*)$/i;

/** Dark letters on a light color, light ones on a dark color. */
function inkOn(swatch) {
  const [red, green, blue] = getComputedStyle(swatch)
    .backgroundColor.match(/[\d.]+/g)
    .map(Number);
  return red * 0.299 + green * 0.587 + blue * 0.114 > 150 ? "#111" : "#fff";
}

export default function palette(app) {
  app.chatBlock("palette", (element, { text }) => {
    const colors = text
      .split(/\r?\n/)
      .map((line) => LINE.exec(line))
      .filter((found) => found && CSS.supports("color", found[1]))
      .map(([, color, name]) => ({ color, name: name.trim() }));
    if (colors.length === 0) {
      element.textContent = text;
      return;
    }
    const root = document.createElement("div");
    root.className = "palette";
    for (const { color, name } of colors) {
      const swatch = document.createElement("button");
      swatch.className = "palette-swatch";
      swatch.style.backgroundColor = color;
      swatch.title = "Copy";
      const label = document.createElement("strong");
      label.textContent = name || color;
      const code = document.createElement("span");
      code.textContent = name ? color : "";
      swatch.append(label, code);
      swatch.addEventListener("click", async () => {
        await navigator.clipboard.writeText(color);
        app.toast({ title: `Copied ${color}`, text: name, kind: "success" });
      });
      root.append(swatch);
    }
    const use = document.createElement("button");
    use.className = "palette-use";
    use.textContent = "Use these colors";
    use.addEventListener("click", () =>
      app.chat.write(`Use these colors: ${colors.map(({ color, name }) => `${name} ${color}`.trim()).join(", ")}. `),
    );
    element.append(root, use);
    for (const swatch of root.children) swatch.style.color = inkOn(swatch);
  });
}
