export type SharePreviewProps = {
  siteName: string | undefined;
  /** The share image, when this page can draw it: an address. */
  image: string | undefined;
  /** The tab's icon, when this page can draw it. */
  icon: string | undefined;
};

/**
 * What a shared link and a browser tab show of the site, drawn as they will be: the picture, the name, the icon. A
 * page's own title and description are the page's — the card says where they come from instead of making them up.
 */
const SharePreview = ({ siteName, image, icon }: SharePreviewProps) => {
  const name = siteName ?? 'Your site';

  return (
    <figure className="m-0 flex flex-col gap-3">
      <figcaption className="text-ui-fg-subtle text-[11px] font-semibold tracking-wider uppercase">Preview</figcaption>
      <div className="border-ui-line bg-ui-raised overflow-hidden rounded-lg border">
        {image !== undefined && <img src={image} alt="" className="aspect-[1200/630] w-full object-cover" />}
        {image === undefined && (
          <div className="from-primary-700 to-primary-400 flex aspect-[1200/630] w-full items-center justify-center bg-linear-135 text-lg font-bold text-white">
            {name}
          </div>
        )}
        <div className="flex flex-col gap-0.5 px-3.5 py-3">
          <span className="text-ui-fg text-sm font-semibold">{name}</span>
          <span className="text-ui-fg-subtle text-xs">
            Each page’s own title and description, from Search & sharing in its settings.
          </span>
        </div>
      </div>
      <div className="border-ui-line bg-ui-raised flex h-8 w-56 items-center gap-2 rounded-t-lg border border-b-0 px-3">
        {icon !== undefined && <img src={icon} alt="" width={14} height={14} className="size-3.5 shrink-0" />}
        {icon === undefined && <span className="bg-ui-line-strong size-3.5 shrink-0 rounded-sm" />}
        <span className="text-ui-fg truncate text-xs">{name}</span>
      </div>
    </figure>
  );
};

export default SharePreview;
