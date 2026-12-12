// Descarga de un Blob con un enlace temporal. La URL se libera después del clic.

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    // Algunos navegadores leen la URL justo después del clic: se libera en el siguiente ciclo.
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}
