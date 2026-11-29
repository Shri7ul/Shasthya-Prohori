import { bn } from '../i18n/bn';

export default function Disclaimer() {
  return (
    <aside
      aria-label={bn.disclaimerLabel}
      className="border-b border-amber-300/80 bg-amber-50"
    >
      <div className="mx-auto flex w-full max-w-2xl items-start gap-2.5 px-4 py-2.5">
        <span aria-hidden="true" className="mt-0.5 text-base leading-none">
          {bn.disclaimerEmoji}
        </span>
        <p className="text-[12px] font-semibold leading-relaxed text-amber-950">
          <span className="font-bold">{bn.disclaimerLabel}: </span>
          {bn.disclaimer}
        </p>
      </div>
    </aside>
  );
}
