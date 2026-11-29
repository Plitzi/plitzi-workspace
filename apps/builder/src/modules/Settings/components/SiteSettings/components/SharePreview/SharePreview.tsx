export type SharePreviewProps = {
  siteName: string | undefined;
  /** The share image, when this page can draw it: an address. */
  image: string | undefined;
  /** The tab's icon, when this page can draw it. */
  icon: string | undefined;
};

/**
 * The site as two places show it, each named: a browser — its tab on top with the icon and the name — and a link
 * shared in a chat, with its picture. A page's own title and description are the page's: the card says where they
 * come from instead of making them up.
 */
const SharePreview = ({ siteName, image, icon }: SharePreviewProps) => {
  const name = siteName ?? 'Your site';

  return (
    <div className="flex flex-col gap-4">
      <figure className="m-0 flex flex-col gap-2">
        <figcaption className="text-ui-fg-subtle text-[11px] font-semibold tracking-wider uppercase">
          In a browser
        </figcaption>
        <div aria-hidden="true" className="border-ui-line overflow-hidden rounded-lg border">
          <div className="bg-ui-hover flex items-end gap-2 px-2.5 pt-2">
            <span className="flex gap-1 pb-2.5">
              <span className="size-2 rounded-full bg-red-400/80" />
              <span className="size-2 rounded-full bg-amber-400/80" />
              <span className="size-2 rounded-full bg-emerald-400/80" />
            </span>
            <span className="bg-ui-panel flex h-7 max-w-44 min-w-0 items-center gap-1.5 rounded-t-md px-2.5">
              {icon !== undefined && <img src={icon} alt="" width={12} height={12} className="size-3 shrink-0" />}
              {icon === undefined && <span className="bg-ui-line-strong size-3 shrink-0 rounded-sm" />}
              <span className="text-ui-fg truncate text-[11px]">{name}</span>
            </span>
          </div>
          <div className="bg-ui-panel flex flex-col gap-2 px-2.5 pt-1.5 pb-3">
            <span className="bg-ui-raised text-ui-fg-subtle flex h-5 items-center gap-1.5 rounded-full px-2.5 text-[10px]">
              <i className="fa-solid fa-lock text-[8px]" />
            </span>
            <span className="bg-ui-raised h-2 w-2/3 rounded-full" />
            <span className="bg-ui-raised h-2 w-1/2 rounded-full" />
          </div>
        </div>
      </figure>
      <figure className="m-0 flex flex-col gap-2">
        <figcaption className="text-ui-fg-subtle text-[11px] font-semibold tracking-wider uppercase">
          Shared as a link
        </figcaption>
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
              Each page’s own title and description, from Search &amp; sharing in its settings.
            </span>
          </div>
        </div>
      </figure>
    </div>
  );
};

export default SharePreview;
