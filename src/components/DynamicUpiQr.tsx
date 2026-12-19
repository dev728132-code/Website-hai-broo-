import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface DynamicUpiQrProps {
  upiUri: string;
  upiId: string;
  payeeName: string;
  amountInr: number;
  customQrImageUrl?: string;
}

export const DynamicUpiQr: React.FC<DynamicUpiQrProps> = ({
  upiUri,
  upiId,
  payeeName,
  amountInr,
  customQrImageUrl,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [useDynamic, setUseDynamic] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#030b16',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  const showCustom = Boolean(customQrImageUrl && customQrImageUrl.trim() && !useDynamic);
  const src = showCustom ? customQrImageUrl!.trim() : qrDataUrl;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative rounded-2xl border-2 border-cyan-300/60 bg-white p-2.5 shadow-[0_0_28px_rgba(56,217,255,0.22)]">
        {src ? (
          <img
            src={src}
            alt={`UPI QR Scanner for ₹${amountInr} to ${payeeName} (${upiId})`}
            className="w-44 h-44 object-contain rounded-lg"
          />
        ) : (
          <div className="w-44 h-44 flex items-center justify-center font-mono text-[10px] text-slate-600">
            Generating QR…
          </div>
        )}
        <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#030b16] border border-cyan-300/70 font-mono text-[9px] font-black text-cyan-200 whitespace-nowrap shadow">
          ₹{amountInr} · {payeeName}
        </span>
      </div>

      {customQrImageUrl && customQrImageUrl.trim() && (
        <button
          type="button"
          onClick={() => setUseDynamic((v) => !v)}
          className="mt-1 font-mono text-[8.5px] font-bold text-cyan-300/80 underline cursor-pointer"
        >
          {useDynamic ? 'Switch to static QR image' : `Switch to ₹${amountInr} auto-amount QR`}
        </button>
      )}
    </div>
  );
};
