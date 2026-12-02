import {
  FLAVOR_FAMILIES,
  type FlavorFamily,
  grindSchema,
  planIdSchema,
  type SavedTasteProfile,
  suggestGrind,
  suggestPlan,
  webRoutes,
} from '@caffio/shared';
import { type ReactNode, type SubmitEvent, useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../lib/api';
import { useSaveTasteExclusions, useSaveTasteProfile, useTasteProfile } from '../taste/api';
import { Choice, TasteSummary } from '../taste/components';
import { FLAVOR_LABEL, GRIND_LABEL, PLAN_LABEL, PROFILE_CONTENT } from '../taste/content';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';

function ProfileCards({ profile }: { profile: SavedTasteProfile }): ReactNode {
  const save = useSaveTasteProfile();
  const update = (changes: Partial<Pick<SavedTasteProfile, 'plan' | 'grind'>>): void => {
    save.mutate({ answers: profile.answers, grind: profile.grind, plan: profile.plan, ...changes });
  };

  return (
    <>
      <section className="card" aria-labelledby="card-paladar">
        <h2 id="card-paladar">Seu paladar</h2>
        <TasteSummary vector={profile.vector} flavors={profile.answers.flavors} />
        <Link className="btn btn-ghost" to={webRoutes.accountTasteQuiz}>
          Refazer o questionário
        </Link>
      </section>

      <section className="card" aria-labelledby="card-preferencias">
        <h2 id="card-preferencias">Plano e moagem</h2>
        <p className="mut">A moagem vale para os próximos envios. O plano é só a nossa sugestão.</p>
        {save.error && <Alert tone="error">{errorMessage(save.error)}</Alert>}
        <Choice
          label="Plano sugerido"
          value={profile.plan}
          suggested={suggestPlan(profile.answers.cupsPerDay)}
          options={planIdSchema.options}
          labels={PLAN_LABEL}
          onChange={(plan) => {
            update({ plan });
          }}
        />
        <Choice
          label="Moagem"
          value={profile.grind}
          suggested={suggestGrind(profile.answers.brewMethod)}
          options={grindSchema.options}
          labels={GRIND_LABEL}
          onChange={(grind) => {
            update({ grind });
          }}
        />
        <p className="small mut" role="status">
          {save.isPending ? 'Salvando…' : save.isSuccess ? 'Salvo.' : ''}
        </p>
      </section>
    </>
  );
}

/** "Nunca me envie": sabores que a alocação do mês não pode mandar para esta pessoa. */
function ExclusionsCard({ saved }: { saved: readonly FlavorFamily[] }): ReactNode {
  const save = useSaveTasteExclusions();
  const [selected, setSelected] = useState<readonly FlavorFamily[]>(saved);
  const dirty = [...selected].sort().join() !== [...saved].sort().join();

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    save.mutate(selected);
  };

  return (
    <section className="card" aria-labelledby="card-exclusoes">
      <h2 id="card-exclusoes">Nunca me envie</h2>
      <form onSubmit={submit}>
        <fieldset>
          <legend className="mut">
            Marque os sabores que você não quer receber de jeito nenhum. Cafés em que eles se
            destacam ficam fora dos seus envios.
          </legend>
          <div className="checks">
            {FLAVOR_FAMILIES.map((family) => (
              <label key={family} className="check">
                <input
                  type="checkbox"
                  checked={selected.includes(family)}
                  onChange={(event) => {
                    save.reset();
                    setSelected(
                      event.target.checked
                        ? [...selected, family]
                        : selected.filter((item) => item !== family),
                    );
                  }}
                />
                {FLAVOR_LABEL[family]}
              </label>
            ))}
          </div>
        </fieldset>
        {selected.length === FLAVOR_FAMILIES.length && (
          <Alert>
            Com todos os sabores marcados, nenhum café do mês serve. Nesse caso a nossa equipe entra
            em contato antes de enviar.
          </Alert>
        )}
        {save.error && <Alert tone="error">{errorMessage(save.error)}</Alert>}
        {save.isSuccess && !dirty && <Alert tone="success">Lista salva.</Alert>}
        <Button type="submit" busy={save.isPending} disabled={!dirty}>
          Salvar lista
        </Button>
      </form>
    </section>
  );
}

export function AccountTastePage(): ReactNode {
  const taste = useTasteProfile();

  if (taste.isPending) {
    return (
      <p className="working" role="status">
        <span className="spinner" aria-hidden="true" />
        Carregando seu paladar…
      </p>
    );
  }
  if (taste.isError) return <Alert tone="error">{errorMessage(taste.error)}</Alert>;

  const { profile, exclusions } = taste.data;
  return (
    <>
      <p className="eyebrow mono">$ caffio taste --show</p>
      {profile ? (
        <>
          <h1>
            Seu perfil é <em>{PROFILE_CONTENT[profile.profile].name}</em>.
          </h1>
          <p className="lead">{PROFILE_CONTENT[profile.profile].text}</p>
        </>
      ) : (
        <>
          <h1>
            Qual é o seu <em>café</em>?
          </h1>
          <p className="lead mut">
            São 7 perguntas rápidas, sem jargão. Com as respostas a gente escolhe, todo mês, o café
            mais parecido com o seu gosto.
          </p>
          <div>
            <Link className="btn btn-primary" to={webRoutes.accountTasteQuiz}>
              Descobrir meu café
            </Link>
          </div>
        </>
      )}
      <div className="cards">
        {profile && <ProfileCards profile={profile} />}
        <ExclusionsCard saved={exclusions} />
      </div>
    </>
  );
}
