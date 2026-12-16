// Browser-only no-op stubs for personal-link and photo server actions used in Vite UI harnesses.
export async function previewPersonalPapelitoAction() {
  return { success: false as const, error: "Stub de prueba." };
}

export async function openPersonalPapelitoAction() {
  return { success: false as const, error: "Stub de prueba." };
}

export async function choosePersonalPapelitoWishAction() {
  return { success: false as const, error: "Stub de prueba." };
}

export async function uploadWishPhotoAction() {
  return { success: false as const, error: "Stub de prueba." };
}

export async function removeWishPhotoAction() {
  return { success: false as const, error: "Stub de prueba." };
}

export async function linkPreviewAction() {
  return { success: false as const, error: "Stub de prueba." };
}
