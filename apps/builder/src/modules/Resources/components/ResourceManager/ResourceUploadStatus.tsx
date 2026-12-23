import clsx from 'clsx';

export type ResourceUploadStatusProps = {
  processing?: boolean;
  progressUpload?: number;
  isUploaded?: boolean;
  onUpload?: () => void;
  onCancel?: () => void;
};

type OverPictureProps = { icon: string; label: string; danger?: boolean; onClick?: () => void };

const OverPicture = ({ icon, label, danger, onClick }: OverPictureProps) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    className={clsx(
      'flex size-9 items-center justify-center rounded-full bg-black/60 text-base text-white',
      danger ? 'hover:bg-red-600' : 'hover:bg-primary-500'
    )}
    onClick={onClick}
  >
    <i className={icon} />
  </button>
);

/** What a file being added offers over its picture: sent or left out, then how far it is and the way to stop it. */
const ResourceUploadStatus = ({
  processing = false,
  progressUpload = 0,
  isUploaded = false,
  onUpload,
  onCancel
}: ResourceUploadStatusProps) => (
  <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-md bg-black/50 text-white">
    {processing && <i className="fa-solid fa-circle-notch fa-2x motion-safe:animate-spin" title="Processing" />}
    {!processing && isUploaded && (
      <span className="rounded-full bg-black/60 px-2 py-1 text-xs font-semibold tabular-nums">{progressUpload}%</span>
    )}
    {!processing && !isUploaded && <OverPicture icon="fa-solid fa-cloud-arrow-up" label="Upload" onClick={onUpload} />}
    {!processing && <OverPicture danger icon="fa-solid fa-xmark" label="Cancel" onClick={onCancel} />}
  </div>
);

export default ResourceUploadStatus;
