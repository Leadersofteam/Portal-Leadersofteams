import { SzkieletPanelu } from '@/components/v17/moje';
import { Rama } from '@/components/v17/rama';

export default function Loading() {
  return (
    <Rama aktywny="powiadomienia" szeroka reszta>
      <div className="naglowek">
        <p className="sp-tytul">Powiadomienia</p>
      </div>
      <SzkieletPanelu />
    </Rama>
  );
}
