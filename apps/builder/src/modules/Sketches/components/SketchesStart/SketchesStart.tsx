import Button from '@plitzi/plitzi-ui/Button';

import EmptyState from '@pmodules/App/components/EmptyState';
import Notice from '@pmodules/App/components/Notice';
import CanvasGround from '@pmodules/Builder/components/CanvasGround';

export type SketchesStartProps = {
  loading: boolean;
  failed: boolean;
  /** Why no sketch can be made — the plan's all used — or why the last one was not. */
  refusal?: string;
  onCreate: () => void;
};

/** A space with no sketch yet: what one is for, and the way to make the first — on the builder's ground. */
const SketchesStart = ({ loading, failed, refusal, onCreate }: SketchesStartProps) => (
  <CanvasGround className="flex min-h-0 grow basis-0 items-center justify-center p-6">
    <div className="w-full max-w-lg">
      {!loading && !failed && (
        <EmptyState
          icon="fa-solid fa-pen-ruler"
          title="Try ideas before they are pages"
          description="A sketch is an open surface of pages made of the space's own elements and design: three takes on the home page, a new pricing table. Nothing on it changes the space."
          action={
            <Button size="sm" disabled={refusal !== undefined} onClick={onCreate}>
              New sketch
            </Button>
          }
        />
      )}
      {loading && <p className="text-ui-fg-muted text-center text-sm">Reading the space's sketches…</p>}
      {failed && <Notice tone="danger">The space's sketches could not be read.</Notice>}
      {refusal && !failed && <Notice tone="caution">{refusal}</Notice>}
    </div>
  </CanvasGround>
);

export default SketchesStart;
