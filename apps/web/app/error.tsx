"use client";
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <main className="login">
      Görünüm yüklenemedi. <button onClick={reset}>Yeniden dene</button>
    </main>
  );
}
