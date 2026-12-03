export function closeGalleryTaxonomyManager() {
  document
    .querySelectorAll<HTMLDetailsElement>("[data-gallery-taxonomy-manager]")
    .forEach((manager) => {
      manager.open = false;
    });
}
