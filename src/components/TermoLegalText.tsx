import React, { useState } from 'react';
import { Gift } from 'lucide-react';

export const TermoLegalText: React.FC = () => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section id="termo" className="space-y-10">
      {/* Masthead / Editorial Split Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-stone-200 rounded-2xl p-6 sm:p-10">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 tracking-wide">
              <span>Associação Vidapontocom</span>
              <span aria-hidden="true">·</span>
              <span>Campanha Natal Feliz 2026</span>
              <span aria-hidden="true">·</span>
              <span>Documento de Adesão</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-serif font-semibold leading-[1.15] text-stone-900">
              Termo de Participação, Responsabilidade e Cessão de Imagem
            </h1>

            <p className="text-base leading-relaxed text-stone-600 max-w-prose">
              Este documento formaliza a inscrição da criança participante na ação solidária{' '}
              <strong className="font-semibold text-stone-800">Natal Feliz 2026</strong>, promovida pela{' '}
              <strong className="font-semibold text-stone-800">Associação Vidapontocom</strong>, garantindo a
              correta identificação do responsável legal, a adequação do presente e a transparência no tratamento
              dos dados pessoais.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-xs text-stone-500">Organização</div>
              <div className="font-medium text-stone-900 mt-0.5">Associação Vidapontocom</div>
            </div>
            <div>
              <div className="text-xs text-stone-500">Edição</div>
              <div className="font-medium text-stone-900 mt-0.5 tabular-nums">Natal Feliz 2026</div>
            </div>
            <div>
              <div className="text-xs text-stone-500">Validação</div>
              <div className="font-medium text-stone-900 mt-0.5">Assinatura + Protocolo</div>
            </div>
          </div>
        </div>

        <figure className="lg:col-span-5 flex flex-col">
          <div className="relative flex-1 min-h-[240px] rounded-2xl overflow-hidden border border-stone-200 bg-stone-100">
            {!imgFailed ? (
              <img
                src="/src/assets/images/natal_feliz_hero_1796766313551.jpg"
                alt="Presentes de Natal embalados com papel kraft e fitas verdes preparados para entrega comunitária"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
            ) : (
              <div className="w-full h-full min-h-[240px] bg-gradient-to-br from-stone-100 via-[#F3EFE6] to-stone-200 flex flex-col items-center justify-center p-8 text-center">
                <Gift className="w-10 h-10 text-[#14532D] mb-3" aria-hidden="true" />
                <p className="font-serif text-lg text-stone-800">Natal Feliz 2026</p>
                <p className="text-xs text-stone-500 mt-1">Associação Vidapontocom</p>
              </div>
            )}
          </div>
          <figcaption className="text-xs font-serif italic text-stone-500 mt-2.5">
            Ação comunitária de entrega de presentes · Campanha Natal Feliz 2026.
          </figcaption>
        </figure>
      </div>

      {/* Institutional Legal Clauses */}
      <article className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-10">
        <div className="max-w-3xl space-y-6">
          <div className="pb-4 border-b border-stone-200">
            <h2 className="text-xl sm:text-2xl font-serif font-semibold text-stone-900">
              Cláusulas e Condições de Participação
            </h2>
            <p className="text-sm text-stone-500 mt-1">
              Leia atentamente os itens abaixo antes de preencher os dados e registrar sua assinatura eletrônica.
            </p>
          </div>

          <div className="space-y-6 text-[15px] leading-relaxed text-stone-700">
            <div>
              <h3 className="font-serif font-semibold text-stone-900 text-base mb-1.5">
                01. Objeto da Campanha e Responsabilidade Legal
              </h3>
              <p>
                O(A) signatário(a), na qualidade de pai, mãe ou responsável legal pela criança indicada neste
                cadastro, manifesta sua livre concordância com a participação da criança na campanha{' '}
                <strong>Natal Feliz 2026</strong>, realizada sem fins lucrativos pela Associação Vidapontocom.
              </p>
            </div>

            <div>
              <h3 className="font-serif font-semibold text-stone-900 text-base mb-1.5">
                02. Veracidade das Informações e Retirada do Presente
              </h3>
              <p>
                O responsável legal declara que todas as informações prestadas — incluindo documento oficial,
                CPF, endereço, parentesco, data de nascimento, numeração de roupa/calçado e preferência de
                presente — são verdadeiras e atualizadas. A entrega do presente é gratuita, pessoal e condicionada
                à conferência do documento com foto do responsável no ato da retirada, conforme cronograma
                informado pela organização.
              </p>
            </div>

            <div>
              <h3 className="font-serif font-semibold text-stone-900 text-base mb-1.5">
                03. Cessão de Uso de Imagem e Voz (Opcional)
              </h3>
              <p>
                No formulário abaixo, o responsável poderá escolher livremente entre <strong>autorizar</strong> ou{' '}
                <strong>não autorizar</strong> o registro e a divulgação de fotografias e vídeos da entrega dos
                presentes nos canais institucionais e relatórios de transparência da Associação Vidapontocom, sem
                qualquer ônus e sem prejuízo à participação da criança caso não autorize.
              </p>
            </div>

            <div>
              <h3 className="font-serif font-semibold text-stone-900 text-base mb-1.5">
                04. Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018)
              </h3>
              <p>
                Os dados pessoais e a assinatura eletrônica coletados neste termo serão utilizados exclusivamente
                para organização logística, auditoria social, prestação de contas e comunicação da campanha Natal
                Feliz 2026, sendo armazenados com controle de acesso pela equipe autorizada da Associação
                Vidapontocom. Para fins de comprovação de autoria e integridade, este registro eletrônico vincula
                o código de protocolo, data/hora local e metadados técnicos do dispositivo utilizado no aceite.
              </p>
            </div>
          </div>
        </div>
      </article>
    </section>
  );
};
