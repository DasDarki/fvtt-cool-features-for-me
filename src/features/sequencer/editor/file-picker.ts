export function openFilePicker(type: string, current: string, onPick: (path: string) => void): void {
  const apps = foundry?.applications?.apps;
  const FilePickerClass =
    apps?.FilePicker?.implementation ?? apps?.FilePicker ?? (globalThis as any).FilePicker;
  if (!FilePickerClass) return;

  try {
    const picker = new FilePickerClass({
      type,
      current: current || "",
      callback: (path: string) => onPick(path),
    });
    picker.render(true);
  } catch (error) {
    console.warn("Cool Feature For Me | Could not open file picker", error);
  }
}

export function bindFilePickers(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>(".cffm-file-browse").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      const wrapper = button.closest(".cffm-file");
      const input = wrapper?.querySelector<HTMLInputElement>("input");
      if (!input) return;
      const type = button.dataset.picker || "audio";
      openFilePicker(type, input.value, (path) => {
        input.value = path;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  });
}

export function fileFieldHtml(id: string, attrs: string, value: string, picker: string): string {
  return `<div class="cffm-file">
    <input type="text" id="${id}" ${attrs} value="${value}"/>
    <button type="button" class="cffm-file-browse" data-picker="${picker}" title="Browse"><i class="fa-solid fa-folder-open"></i></button>
  </div>`;
}
