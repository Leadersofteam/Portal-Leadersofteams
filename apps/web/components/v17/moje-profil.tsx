'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';

import { ApiRequestError, apiFetch } from '@/lib/api';
import type { ProfilLidera } from '@/lib/v17-panel';

import { Info, Pole } from './formy';
import { Ico } from './ico';
import { Aw } from './znaki';

const tresc = (e: unknown, zapas = 'Coś poszło nie tak.') =>
  e instanceof ApiRequestError ? e.message : zapas;

async function wgraj(file: File, kind: 'AVATAR' | 'PORTFOLIO') {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file);
  const r = await apiFetch<{ file: { id: string } }>('/files', { method: 'POST', body: form });
  return r.file.id;
}

export function ProfilFormularz({
  branze,
  profil,
  awatar,
  nazwa,
  szczebel,
  wstep,
}: {
  branze: Array<{ id: string; name: string }>;
  profil: ProfilLidera | null;
  awatar: string | null;
  nazwa: string;
  szczebel: number;
  wstep: ReactNode;
}) {
  const router = useRouter();
  const plik = useRef<HTMLInputElement>(null);
  const [awatarId, setAwatarId] = useState(awatar);
  const [wgrywa, setWgrywa] = useState(false);
  const [trwa, setTrwa] = useState(false);
  const [blad, setBlad] = useState<string | null>(null);
  const [pola, setPola] = useState<{ branza?: string; nagl?: string }>({});
  const [bladPortfolio, setBladPortfolio] = useState<string | null>(null);
  const [dodaje, setDodaje] = useState(false);
  const [obraz, setObraz] = useState<string | null>(null);

  async function zmienAwatar(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setBlad(null);
    setWgrywa(true);
    try {
      const fileId = await wgraj(f, 'AVATAR');
      await apiFetch('/me/avatar', { method: 'PUT', body: JSON.stringify({ fileId }) });
      setAwatarId(fileId);
      router.refresh();
    } catch (err) {
      setBlad(tresc(err, 'Nie udało się wgrać zdjęcia.'));
    } finally {
      setWgrywa(false);
      e.target.value = '';
    }
  }

  async function usunAwatar() {
    setBlad(null);
    try {
      await apiFetch('/me/avatar', { method: 'PUT', body: JSON.stringify({ fileId: null }) });
      if (awatarId) await apiFetch(`/files/${awatarId}`, { method: 'DELETE' }).catch(() => {});
      setAwatarId(null);
      router.refresh();
    } catch (err) {
      setBlad(tresc(err));
    }
  }

  async function zapisz(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const industryId = String(f.get('branza') ?? '');
    const headline = String(f.get('nagl') ?? '').trim();
    const zle = {
      branza: industryId ? undefined : 'Wybierz branżę.',
      nagl: headline.length >= 5 ? undefined : 'Nagłówek ma mieć co najmniej 5 znaków.',
    };
    setPola(zle);
    setBlad(null);
    if (zle.branza || zle.nagl) {
      setBlad('Popraw zaznaczone pole.');
      return;
    }
    setTrwa(true);
    try {
      await apiFetch('/me/leader-profile', {
        method: profil ? 'PATCH' : 'POST',
        body: JSON.stringify({
          industryId,
          headline,
          bio: f.get('bio') || undefined,
          isVisible: f.get('widoczny') === 'on',
          ...(profil ? { orderAlerts: f.get('zlecenia') === 'on' } : {}),
        }),
      });
      router.refresh();
    } catch (err) {
      setBlad(tresc(err));
    } finally {
      setTrwa(false);
    }
  }

  async function dodajPozycje(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const f = new FormData(el);
    setBladPortfolio(null);
    setDodaje(true);
    try {
      const zdjecie = f.get('obraz');
      const imageFileId =
        zdjecie instanceof File && zdjecie.size > 0 ? await wgraj(zdjecie, 'PORTFOLIO') : undefined;
      await apiFetch('/me/leader-profile/portfolio', {
        method: 'POST',
        body: JSON.stringify({
          title: f.get('tytul'),
          ...(f.get('url') ? { url: f.get('url') } : {}),
          ...(f.get('opis') ? { description: f.get('opis') } : {}),
          ...(imageFileId ? { imageFileId } : {}),
        }),
      });
      el.reset();
      setObraz(null);
      router.refresh();
    } catch (err) {
      setBladPortfolio(tresc(err));
    } finally {
      setDodaje(false);
    }
  }

  async function usunPozycje(id: string) {
    setBladPortfolio(null);
    try {
      await apiFetch(`/me/leader-profile/portfolio/${id}`, { method: 'DELETE' });
      router.refresh();
    } catch (err) {
      setBladPortfolio(tresc(err, 'Nie udało się usunąć pozycji.'));
    }
  }

  const aria = (id: string, zle?: string) => ({
    'aria-invalid': zle ? true : undefined,
    'aria-describedby': zle ? `${id}-e` : undefined,
  });

  return (
    <div className="mj-wf">
      {wstep}
      {blad ? (
        <Info ikona="warning-circle" rodzaj="zle">
          <b>Nie zapisaliśmy profilu.</b> {blad}
        </Info>
      ) : null}
      <form onSubmit={(e) => void zapisz(e)} noValidate>
        <div className="fs">
          <div className="pf">
            <span className="et">Zdjęcie profilowe</span>
            <div className="mj-kto" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Aw
                name={nazwa}
                size={64}
                level={szczebel}
                src={awatarId ? `/api/v1/files/${awatarId}/thumb` : null}
              />
              <span style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  className="vbtn obrys"
                  type="button"
                  disabled={wgrywa}
                  onClick={() => plik.current?.click()}
                >
                  <Ico n="upload-simple" />
                  {wgrywa ? 'Wgrywanie…' : 'Wybierz zdjęcie'}
                </button>
                {awatarId ? (
                  <button className="vbtn obrys" type="button" onClick={() => void usunAwatar()}>
                    Usuń zdjęcie
                  </button>
                ) : null}
              </span>
              <input
                ref={plik}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Zdjęcie profilowe"
                hidden
                onChange={(e) => void zmienAwatar(e)}
              />
            </div>
            <span className="pom">JPEG, PNG lub WebP, do 5 MB. Widoczne w katalogu Liderów.</span>
          </div>
          <Pole id="branza" etykieta="Branża / kompetencja" blad={pola.branza}>
            <select
              id="branza"
              name="branza"
              defaultValue={profil?.industryId ?? ''}
              {...aria('branza', pola.branza)}
            >
              <option value="" disabled>
                Wybierz branżę
              </option>
              {branze.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Pole>
          <Pole id="nagl" etykieta="Nagłówek: kim jesteś" licznik="min. 5 znaków" blad={pola.nagl}>
            <input
              id="nagl"
              name="nagl"
              maxLength={120}
              placeholder="np. Instalator HVAC z 10-letnim stażem"
              defaultValue={profil?.headline ?? ''}
              {...aria('nagl', pola.nagl)}
            />
          </Pole>
          <Pole id="bio" etykieta="O Tobie" licznik="opcjonalnie">
            <textarea
              id="bio"
              name="bio"
              rows={4}
              maxLength={5000}
              defaultValue={profil?.bio ?? ''}
            />
          </Pole>
          {/* Spoza makiety: bez tego pola ukrytego profilu nie dałoby się już włączyć. */}
          <label
            className="pom"
            style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}
          >
            <input
              type="checkbox"
              name="widoczny"
              data-cel-ok
              style={{ accentColor: 'var(--primary-500)', width: 20, height: 20 }}
              defaultChecked={profil?.isVisible ?? true}
            />
            Profil widoczny publicznie
          </label>
          {profil ? (
            <label
              className="pom"
              style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}
            >
              <input
                type="checkbox"
                name="zlecenia"
                data-cel-ok
                style={{ accentColor: 'var(--primary-500)', width: 20, height: 20 }}
                defaultChecked={!profil.orderAlertsOptOutAt}
              />
              Powiadamiaj mnie o nowych zleceniach w mojej branży. Imienne zaproszenia przychodzą
              zawsze.
            </label>
          ) : null}
        </div>
        <div className="mj-pasek">
          <span className="sp" />
          <button className="vbtn glowny" type="submit" disabled={trwa}>
            {trwa ? 'Zapisywanie…' : profil ? 'Zapisz profil' : 'Utwórz profil'}
          </button>
        </div>
      </form>

      {profil ? (
        <>
          <h2 className="mj-h" style={{ paddingLeft: 0, paddingRight: 0 }}>
            Portfolio<small>Firmy widzą je na Twoim profilu</small>
          </h2>
          {bladPortfolio ? (
            <Info ikona="warning-circle" rodzaj="zle">
              {bladPortfolio}
            </Info>
          ) : null}
          {profil.portfolioItems.length > 0 ? (
            <ul className="mj-lista mj-lista-w">
              {profil.portfolioItems.map((p) => (
                <li className="mj-w" key={p.id}>
                  <span className="mj-ik">
                    <Ico n="image" />
                  </span>
                  <div className="mj-t">
                    <b>{p.title}</b>
                    <small>
                      {p.url && p.imageFileId
                        ? 'Link i zdjęcie dodane'
                        : p.url
                          ? 'Link dodany'
                          : p.imageFileId
                            ? 'Zdjęcie dodane'
                            : 'Bez zdjęcia'}
                    </small>
                  </div>
                  <div className="mj-p">
                    <button
                      className="vbtn obrys"
                      type="button"
                      aria-label={`Usuń ${p.title}`}
                      onClick={() => void usunPozycje(p.id)}
                    >
                      Usuń
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mj-pusta" style={{ paddingLeft: 0 }}>
              Dodaj zrealizowane projekty — Firmy widzą je na Twoim profilu.
            </p>
          )}
          <form onSubmit={(e) => void dodajPozycje(e)}>
            <div className="fs" style={{ marginTop: 16 }}>
              <Pole id="pt" etykieta="Tytuł projektu">
                <input id="pt" name="tytul" required minLength={2} maxLength={120} />
              </Pole>
              <Pole id="pu" etykieta="Link" licznik="opcjonalnie">
                <input id="pu" name="url" type="url" maxLength={500} placeholder="https://" />
              </Pole>
              <Pole id="pd" etykieta="Opis" licznik="opcjonalnie">
                <textarea id="pd" name="opis" rows={3} maxLength={1000} />
              </Pole>
              {/* Spoza makiety: stary ekran pozwalał dodać zdjęcie projektu — bez pola byłaby to regresja. */}
              <div className="pf">
                <span className="et">Zdjęcie projektu</span>
                <span>
                  <label className="vbtn obrys" htmlFor="po">
                    <Ico n="upload-simple" />
                    {obraz ?? 'Wybierz plik'}
                  </label>
                  <input
                    id="po"
                    className="sr"
                    name="obraz"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setObraz(e.target.files?.[0]?.name ?? null)}
                  />
                </span>
                <span className="pom">Opcjonalnie, do 5 MB.</span>
              </div>
            </div>
            <div className="mj-pasek">
              <span className="sp" />
              <button className="vbtn obrys" type="submit" disabled={dodaje}>
                <Ico n="plus" />
                {dodaje ? 'Dodaję…' : 'Dodaj do portfolio'}
              </button>
            </div>
          </form>
        </>
      ) : null}
    </div>
  );
}
