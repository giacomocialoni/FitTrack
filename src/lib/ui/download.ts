/** Salva un testo come file scaricato (su iPhone si apre il foglio di condivisione o l'anteprima). */
export function downloadText(fileName: string, text: string, type = "application/json"): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  // Il browser legge il file dopo il clic: lo si libera solo più tardi.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
