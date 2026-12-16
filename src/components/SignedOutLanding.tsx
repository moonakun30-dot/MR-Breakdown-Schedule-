import React from 'react';
import { FileSpreadsheet, ClipboardCheck, Layers, ArrowRight } from 'lucide-react';
import { STANDARD_HEADERS } from '../types/mr';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            MR Breakdown Monitor
          </span>
          <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Integrasi Google Sheets
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-14 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:24px_24px]">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-7 bg-slate-50/90 p-2 rounded-xl">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-blue-700 tracking-wide">
                Pemantauan Material Request Maintenance
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
                Input & Monitoring MR Breakdown Schedule dan Unschedule
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Catat permintaan material unit secara terstruktur dan sinkronkan langsung ke Google Spreadsheets—tanpa salin-tempel manual antar tim maintenance, warehouse, dan procurement.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ClipboardCheck className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>Kolom Terstandar</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Code Unit, No MR, Tanggal Input, Description, Qty, Part Number, Status Order, Status Supply, Tanggal Supply.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Layers className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>Schedule & Unschedule</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pisahkan dan pantau kebutuhan breakdown terencana maupun darurat beserta rekapitulasi per Code Unit.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <FileSpreadsheet className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>Live Google Sheets</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Buat spreadsheet baru atau hubungkan spreadsheet tim yang sudah berjalan secara real-time.
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Struktur Kolom Sinkronisasi Google Sheets
              </p>
              <p className="font-mono text-[11px] text-slate-600 leading-relaxed">
                {STANDARD_HEADERS.join(' · ')}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-xl p-7 shadow-xs space-y-6">
              <div className="space-y-2">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Hubungkan Akun Google
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Masuk dengan Google untuk mengakses dan memperbarui data spreadsheet Material Request Anda dengan aman.
                </p>
              </div>

              {notice && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-md px-3.5 py-2.5 text-xs text-red-700 leading-relaxed"
                >
                  {notice}
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button w-full"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn ? 'Menghubungkan...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <span>Akses khusus Google Sheets</span>
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <span>Siap pakai</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
