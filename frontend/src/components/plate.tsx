/**
 * A vehicle shown as its Moroccan number plate: digits | letter | region,
 * on a white plate with a black border. Anything that doesn't match the
 * Moroccan format is shown as-is on the same plate.
 */
const MOROCCAN = /^(\d{1,6})-([A-Z؀-ۿ]{1,2})-(\d{1,3})$/u;

export function Plate({ plate, size = 'md' }: { plate: string; size?: 'sm' | 'md' | 'lg' }) {
  // justify-self/self-start: never stretch when placed in a grid or flex column.
  const m = MOROCCAN.exec(plate);
  const sizes = {
    sm: 'text-[15px] h-7 px-2 gap-1.5',
    md: 'text-[18px] h-8 px-2.5 gap-2',
    lg: 'text-[28px] h-12 px-4 gap-3 border-[3px]',
  } as const;

  return (
    <span
      className={`inline-flex w-fit items-center justify-self-start rounded-(--radius-plate) border-2 border-ink bg-white font-plate font-semibold leading-none tracking-wide text-ink whitespace-nowrap ${sizes[size]}`}
      aria-label={`Immatriculation ${plate}`}
    >
      {m ? (
        <>
          <span>{m[1]}</span>
          <span aria-hidden className="h-[62%] w-px bg-ink" />
          <span>{m[2]}</span>
          <span aria-hidden className="h-[62%] w-px bg-ink" />
          <span>{m[3]}</span>
        </>
      ) : (
        <span>{plate}</span>
      )}
    </span>
  );
}
