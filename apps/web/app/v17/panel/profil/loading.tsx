import { SzkieletPanelu } from '@/components/v17/moje';
import { Rama } from '@/components/v17/rama';

export default function Loading() {
  return (
    <Rama aktywny="" szeroka reszta>
      <div className="naglowek">
        <h1>Profil Lidera</h1>
      </div>
      <SzkieletPanelu />
    </Rama>
  );
}
