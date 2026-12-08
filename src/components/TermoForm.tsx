import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Info, Loader2, RotateCcw } from 'lucide-react';
import { TermoFormValues, TermoPayload } from '../types/termo';
import {
  calculateAgeLabel,
  collectDeviceInfo,
  formatCpf,
  formatLocalDateTime,
  formatPhone,
  generateProtocol,
  isValidCpf,
  isValidEmail,
  isValidPhone,
} from '../utils/validators';
import { SignaturePad } from './SignaturePad';

interface TermoFormProps {
  hasActiveDestination: boolean;
  onSubmitPayload: (payload: TermoPayload) => Promise<void>;
  onNavigateIntegration: () => void;
}

const INITIAL_VALUES: TermoFormValues = {
  responsavel: '',
  documento: '',
  cpf: '',
  endereco: '',
  telefone: '',
  email: '',
  crianca: '',
  nascimento: '',
  parentesco: '',
  tamanhoRoupa: '',
  tamanhoCalcado: '',
  preferencia: '',
  cessaoImagem: '',
  aceiteVeracidade: false,
  aceiteRetirada: false,
  aceiteLgpd: false,
  assinaturaDigitada: '',
};

const PARENTESCO_OPTIONS = [
  'Mãe',
  'Pai',
  'Avó / Avô',
  'Tia / Tio',
  'Irmã / Irmão maior',
  'Guardião / Responsável Legal',
  'Outro',
];

type FormErrors = Partial<Record<keyof TermoFormValues | 'assinaturaDesenhada', string>>;

export const TermoForm: React.FC<TermoFormProps> = ({
  hasActiveDestination,
  onSubmitPayload,
  onNavigateIntegration,
}) => {
  const [values, setValues] = useState<TermoFormValues>(INITIAL_VALUES);
  const [signaturePng, setSignaturePng] = useState<string>('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const devicePreview = useMemo(() => collectDeviceInfo(), []);
  const ageLabel = useMemo(() => calculateAgeLabel(values.nascimento), [values.nascimento]);

  const setField = <K extends keyof TermoFormValues>(key: K, value: TermoFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};

    if (values.responsavel.trim().length < 5) {
      nextErrors.responsavel = 'Informe o nome completo do responsável legal.';
    }
    if (values.documento.trim().length < 4) {
      nextErrors.documento = 'Informe o número do RG, CIN ou documento oficial.';
    }
    if (!isValidCpf(values.cpf)) {
      nextErrors.cpf = 'Informe um CPF válido com 11 dígitos.';
    }
    if (!isValidPhone(values.telefone)) {
      nextErrors.telefone = 'Informe um telefone ou WhatsApp válido com DDD.';
    }
    if (!isValidEmail(values.email)) {
      nextErrors.email = 'Formato de e-mail inválido.';
    }
    if (values.endereco.trim().length < 8) {
      nextErrors.endereco = 'Informe o endereço completo (rua, número e bairro).';
    }
    if (values.crianca.trim().length < 3) {
      nextErrors.crianca = 'Informe o nome completo da criança.';
    }
    if (!values.nascimento) {
      nextErrors.nascimento = 'Informe a data de nascimento da criança.';
    } else if (ageLabel === 'Data futura') {
      nextErrors.nascimento = 'A data de nascimento não pode ser futura.';
    }
    if (!values.parentesco) {
      nextErrors.parentesco = 'Selecione o grau de parentesco.';
    }
    if (!values.tamanhoRoupa.trim()) {
      nextErrors.tamanhoRoupa = 'Informe o tamanho de roupa.';
    }
    if (!values.tamanhoCalcado.trim()) {
      nextErrors.tamanhoCalcado = 'Informe a numeração do calçado.';
    }
    if (values.preferencia.trim().length < 3) {
      nextErrors.preferencia = 'Informe uma preferência ou sugestão de presente.';
    }
    if (!values.cessaoImagem) {
      nextErrors.cessaoImagem = 'Selecione uma opção quanto à cessão de imagem.';
    }
    if (!values.aceiteVeracidade) {
      nextErrors.aceiteVeracidade = 'Confirme a veracidade das informações.';
    }
    if (!values.aceiteRetirada) {
      nextErrors.aceiteRetirada = 'Confirme ciência das regras de retirada.';
    }
    if (!values.aceiteLgpd) {
      nextErrors.aceiteLgpd = 'Confirme o consentimento para uso dos dados na campanha.';
    }
    if (values.assinaturaDigitada.trim().length < 4) {
      nextErrors.assinaturaDigitada = 'Digite seu nome completo para confirmar a assinatura.';
    }
    if (!signaturePng) {
      nextErrors.assinaturaDesenhada = 'Desenhe sua assinatura no quadro acima.';
    }

    return nextErrors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      const firstKey = Object.keys(validationErrors)[0];
      const el = document.getElementById(`field-${firstKey}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const payload: TermoPayload = {
        protocolo: generateProtocol(now),
        dataHoraLocal: formatLocalDateTime(now),
        responsavel: values.responsavel.trim(),
        documento: values.documento.trim(),
        cpf: values.cpf.trim(),
        endereco: values.endereco.trim(),
        telefone: values.telefone.trim(),
        email: values.email.trim(),
        crianca: values.crianca.trim(),
        nascimento: values.nascimento,
        parentesco: values.parentesco,
        tamanho: `Roupa: ${values.tamanhoRoupa.trim()} · Calçado: ${values.tamanhoCalcado.trim()}`,
        preferencia: values.preferencia.trim(),
        cessaoImagem: values.cessaoImagem as 'Autorizo' | 'Não autorizo',
        declaracoesAceitas:
          'Veracidade dos dados declarada; Ciência das regras de entrega presencial; Consentimento LGPD Natal Feliz 2026.',
        assinaturaDigitada: values.assinaturaDigitada.trim(),
        assinaturaDesenhada: signaturePng,
        dispositivo: collectDeviceInfo(),
      };

      await onSubmitPayload(payload);
      setValues(INITIAL_VALUES);
      setSignaturePng('');
      setErrors({});
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setValues(INITIAL_VALUES);
    setSignaturePng('');
    setErrors({});
  };

  const inputBase =
    'w-full px-3.5 py-2.5 text-sm bg-white border rounded-xl text-stone-900 placeholder:text-stone-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]';

  return (
    <section id="formulario" className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <p className="text-xs text-stone-500">Preenchimento e Aceite Eletrônico</p>
          <h2 className="text-2xl sm:text-3xl font-serif font-semibold text-stone-900 mt-1">
            Cadastro e Assinatura do Termo
          </h2>
        </div>

        <div className="text-xs text-stone-500">
          Campos marcados com <span className="text-red-700 font-semibold">*</span> são obrigatórios
        </div>
      </div>

      {!hasActiveDestination && (
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
          <div className="flex items-start sm:items-center gap-2.5">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              Planilha Google ainda não vinculada neste aparelho. Os termos assinados serão salvos localmente
              com comprovante e poderão ser enviados depois.
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateIntegration}
            className="text-xs font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            Conectar Drive / Planilha
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-10">
        {/* Block 1: Legal Guardian */}
        <div className="space-y-5">
          <div className="flex items-baseline justify-between border-b border-stone-100 pb-2">
            <h3 className="text-lg font-serif font-semibold text-stone-900">
              01. Dados do Responsável Legal
            </h3>
            <span className="text-xs text-stone-500">Identificação civil</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div id="field-responsavel" className="md:col-span-6 space-y-1.5">
              <label htmlFor="input-responsavel" className="block text-sm font-medium text-stone-800">
                Nome completo do responsável <span className="text-red-700">*</span>
              </label>
              <input
                id="input-responsavel"
                type="text"
                autoComplete="name"
                value={values.responsavel}
                onChange={(e) => setField('responsavel', e.target.value)}
                placeholder="Ex.: Maria Aparecida dos Santos"
                className={`${inputBase} ${errors.responsavel ? 'border-red-500' : 'border-stone-300'}`}
              />
              {errors.responsavel && <p className="text-xs text-red-700">{errors.responsavel}</p>}
            </div>

            <div id="field-documento" className="md:col-span-3 space-y-1.5">
              <label htmlFor="input-documento" className="block text-sm font-medium text-stone-800">
                Documento (RG / CIN) <span className="text-red-700">*</span>
              </label>
              <input
                id="input-documento"
                type="text"
                value={values.documento}
                onChange={(e) => setField('documento', e.target.value)}
                placeholder="Ex.: 45.123.678-9"
                className={`${inputBase} font-mono tabular-nums ${
                  errors.documento ? 'border-red-500' : 'border-stone-300'
                }`}
              />
              {errors.documento && <p className="text-xs text-red-700">{errors.documento}</p>}
            </div>

            <div id="field-cpf" className="md:col-span-3 space-y-1.5">
              <label htmlFor="input-cpf" className="block text-sm font-medium text-stone-800">
                CPF <span className="text-red-700">*</span>
              </label>
              <input
                id="input-cpf"
                type="text"
                inputMode="numeric"
                value={values.cpf}
                onChange={(e) => setField('cpf', formatCpf(e.target.value))}
                placeholder="000.000.000-00"
                maxLength={14}
                className={`${inputBase} font-mono tabular-nums ${
                  errors.cpf ? 'border-red-500' : 'border-stone-300'
                }`}
              />
              {errors.cpf && <p className="text-xs text-red-700">{errors.cpf}</p>}
            </div>

            <div id="field-telefone" className="md:col-span-4 space-y-1.5">
              <label htmlFor="input-telefone" className="block text-sm font-medium text-stone-800">
                Telefone / WhatsApp <span className="text-red-700">*</span>
              </label>
              <input
                id="input-telefone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={values.telefone}
                onChange={(e) => setField('telefone', formatPhone(e.target.value))}
                placeholder="(11) 99999-9999"
                maxLength={15}
                className={`${inputBase} font-mono tabular-nums ${
                  errors.telefone ? 'border-red-500' : 'border-stone-300'
                }`}
              />
              {errors.telefone && <p className="text-xs text-red-700">{errors.telefone}</p>}
            </div>

            <div id="field-email" className="md:col-span-4 space-y-1.5">
              <label htmlFor="input-email" className="block text-sm font-medium text-stone-800">
                E-mail (opcional)
              </label>
              <input
                id="input-email"
                type="email"
                autoComplete="email"
                value={values.email}
                onChange={(e) => setField('email', e.target.value)}
                placeholder="nome@exemplo.com"
                className={`${inputBase} ${errors.email ? 'border-red-500' : 'border-stone-300'}`}
              />
              {errors.email && <p className="text-xs text-red-700">{errors.email}</p>}
            </div>

            <div id="field-endereco" className="md:col-span-12 space-y-1.5">
              <label htmlFor="input-endereco" className="block text-sm font-medium text-stone-800">
                Endereço completo <span className="text-red-700">*</span>
              </label>
              <input
                id="input-endereco"
                type="text"
                autoComplete="street-address"
                value={values.endereco}
                onChange={(e) => setField('endereco', e.target.value)}
                placeholder="Rua, número, complemento, bairro e cidade"
                className={`${inputBase} ${errors.endereco ? 'border-red-500' : 'border-stone-300'}`}
              />
              {errors.endereco && <p className="text-xs text-red-700">{errors.endereco}</p>}
            </div>
          </div>
        </div>

        {/* Block 2: Child & Gift */}
        <div className="space-y-5">
          <div className="flex items-baseline justify-between border-b border-stone-100 pb-2">
            <h3 className="text-lg font-serif font-semibold text-stone-900">
              02. Dados da Criança e Escolha do Presente
            </h3>
            <span className="text-xs text-stone-500">Beneficiário participante</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div id="field-crianca" className="md:col-span-6 space-y-1.5">
              <label htmlFor="input-crianca" className="block text-sm font-medium text-stone-800">
                Nome completo da criança <span className="text-red-700">*</span>
              </label>
              <input
                id="input-crianca"
                type="text"
                value={values.crianca}
                onChange={(e) => setField('crianca', e.target.value)}
                placeholder="Nome completo da criança"
                className={`${inputBase} ${errors.crianca ? 'border-red-500' : 'border-stone-300'}`}
              />
              {errors.crianca && <p className="text-xs text-red-700">{errors.crianca}</p>}
            </div>

            <div id="field-nascimento" className="md:col-span-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="input-nascimento" className="block text-sm font-medium text-stone-800">
                  Nascimento <span className="text-red-700">*</span>
                </label>
                {ageLabel && (
                  <span className="text-xs font-medium text-[#14532D] tabular-nums">{ageLabel}</span>
                )}
              </div>
              <input
                id="input-nascimento"
                type="date"
                value={values.nascimento}
                onChange={(e) => setField('nascimento', e.target.value)}
                className={`${inputBase} font-mono tabular-nums ${
                  errors.nascimento ? 'border-red-500' : 'border-stone-300'
                }`}
              />
              {errors.nascimento && <p className="text-xs text-red-700">{errors.nascimento}</p>}
            </div>

            <div id="field-parentesco" className="md:col-span-3 space-y-1.5">
              <label htmlFor="input-parentesco" className="block text-sm font-medium text-stone-800">
                Parentesco <span className="text-red-700">*</span>
              </label>
              <select
                id="input-parentesco"
                value={values.parentesco}
                onChange={(e) => setField('parentesco', e.target.value)}
                className={`${inputBase} ${errors.parentesco ? 'border-red-500' : 'border-stone-300'}`}
              >
                <option value="">Selecione...</option>
                {PARENTESCO_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {errors.parentesco && <p className="text-xs text-red-700">{errors.parentesco}</p>}
            </div>

            <div id="field-tamanhoRoupa" className="md:col-span-3 space-y-1.5">
              <label htmlFor="input-tamanho-roupa" className="block text-sm font-medium text-stone-800">
                Tamanho de roupa <span className="text-red-700">*</span>
              </label>
              <input
                id="input-tamanho-roupa"
                type="text"
                value={values.tamanhoRoupa}
                onChange={(e) => setField('tamanhoRoupa', e.target.value)}
                placeholder="Ex.: 8, 10, P, M"
                className={`${inputBase} ${errors.tamanhoRoupa ? 'border-red-500' : 'border-stone-300'}`}
              />
              {errors.tamanhoRoupa && <p className="text-xs text-red-700">{errors.tamanhoRoupa}</p>}
            </div>

            <div id="field-tamanhoCalcado" className="md:col-span-3 space-y-1.5">
              <label htmlFor="input-tamanho-calcado" className="block text-sm font-medium text-stone-800">
                Numeração de calçado <span className="text-red-700">*</span>
              </label>
              <input
                id="input-tamanho-calcado"
                type="text"
                value={values.tamanhoCalcado}
                onChange={(e) => setField('tamanhoCalcado', e.target.value)}
                placeholder="Ex.: 30, 34"
                className={`${inputBase} font-mono tabular-nums ${
                  errors.tamanhoCalcado ? 'border-red-500' : 'border-stone-300'
                }`}
              />
              {errors.tamanhoCalcado && <p className="text-xs text-red-700">{errors.tamanhoCalcado}</p>}
            </div>

            <div id="field-preferencia" className="md:col-span-6 space-y-1.5">
              <label htmlFor="input-preferencia" className="block text-sm font-medium text-stone-800">
                Preferência de presente / brinquedo <span className="text-red-700">*</span>
              </label>
              <input
                id="input-preferencia"
                type="text"
                value={values.preferencia}
                onChange={(e) => setField('preferencia', e.target.value)}
                placeholder="Ex.: Bola de futebol, boneca, kit de pintura, livro"
                className={`${inputBase} ${errors.preferencia ? 'border-red-500' : 'border-stone-300'}`}
              />
              {errors.preferencia && <p className="text-xs text-red-700">{errors.preferencia}</p>}
            </div>
          </div>
        </div>

        {/* Block 3: Image Rights & Declarations */}
        <div className="space-y-6">
          <div className="flex items-baseline justify-between border-b border-stone-100 pb-2">
            <h3 className="text-lg font-serif font-semibold text-stone-900">
              03. Cessão de Imagem e Declarações
            </h3>
            <span className="text-xs text-stone-500">Manifestação expressa</span>
          </div>

          <div id="field-cessaoImagem" className="space-y-2.5">
            <p className="text-sm font-medium text-stone-800">
              Autorização de uso de imagem e voz nos registros da campanha <span className="text-red-700">*</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(['Autorizo', 'Não autorizo'] as const).map((option) => {
                const selected = values.cessaoImagem === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setField('cessaoImagem', option)}
                    className={`text-left p-4 rounded-xl border transition-colors flex items-start gap-3 ${
                      selected
                        ? 'border-[#14532D] bg-[#14532D]/[0.04] text-stone-900'
                        : 'border-stone-300 bg-white text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        selected ? 'border-[#14532D] bg-[#14532D] text-white' : 'border-stone-400'
                      }`}
                      aria-hidden="true"
                    >
                      {selected && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <div>
                      <div className="text-sm font-semibold">{option} o uso de imagem</div>
                      <div className="text-xs text-stone-500 mt-0.5 leading-relaxed">
                        {option === 'Autorizo'
                          ? 'Permito fotos e vídeos da entrega em relatórios e canais da Associação Vidapontocom.'
                          : 'Não autorizo divulgação da imagem da criança, mantendo normalmente o recebimento do presente.'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            {errors.cessaoImagem && <p className="text-xs text-red-700">{errors.cessaoImagem}</p>}
          </div>

          <div className="space-y-3 pt-1">
            <p className="text-sm font-medium text-stone-800">
              Declarações obrigatórias <span className="text-red-700">*</span>
            </p>

            <label
              id="field-aceiteVeracidade"
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                values.aceiteVeracidade ? 'border-[#14532D]/40 bg-stone-50/70' : 'border-stone-200 hover:bg-stone-50'
              }`}
            >
              <input
                type="checkbox"
                checked={values.aceiteVeracidade}
                onChange={(e) => setField('aceiteVeracidade', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#14532D] focus:ring-[#14532D]"
              />
              <span className="text-sm text-stone-700 leading-relaxed">
                Declaro ser responsável legal pela criança informada e que todos os dados fornecidos neste
                formulário são verdadeiros.
              </span>
            </label>
            {errors.aceiteVeracidade && <p className="text-xs text-red-700">{errors.aceiteVeracidade}</p>}

            <label
              id="field-aceiteRetirada"
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                values.aceiteRetirada ? 'border-[#14532D]/40 bg-stone-50/70' : 'border-stone-200 hover:bg-stone-50'
              }`}
            >
              <input
                type="checkbox"
                checked={values.aceiteRetirada}
                onChange={(e) => setField('aceiteRetirada', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#14532D] focus:ring-[#14532D]"
              />
              <span className="text-sm text-stone-700 leading-relaxed">
                Estou ciente de que a entrega do presente é gratuita e exige a apresentação de documento oficial
                com foto do responsável na data definida pela organização.
              </span>
            </label>
            {errors.aceiteRetirada && <p className="text-xs text-red-700">{errors.aceiteRetirada}</p>}

            <label
              id="field-aceiteLgpd"
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                values.aceiteLgpd ? 'border-[#14532D]/40 bg-stone-50/70' : 'border-stone-200 hover:bg-stone-50'
              }`}
            >
              <input
                type="checkbox"
                checked={values.aceiteLgpd}
                onChange={(e) => setField('aceiteLgpd', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#14532D] focus:ring-[#14532D]"
              />
              <span className="text-sm text-stone-700 leading-relaxed">
                Concordo com o tratamento dos dados pessoais pela Associação Vidapontocom para organização e
                prestação de contas da campanha Natal Feliz 2026 (LGPD).
              </span>
            </label>
            {errors.aceiteLgpd && <p className="text-xs text-red-700">{errors.aceiteLgpd}</p>}
          </div>
        </div>

        {/* Block 4: Digital Signature */}
        <div className="space-y-6">
          <div className="flex items-baseline justify-between border-b border-stone-100 pb-2">
            <h3 className="text-lg font-serif font-semibold text-stone-900">
              04. Assinatura Eletrônica
            </h3>
            <span className="text-xs text-stone-500">Confirmação nominal e manuscrita</span>
          </div>

          <div id="field-assinaturaDigitada" className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="input-assinatura-digitada" className="block text-sm font-medium text-stone-800">
                Assinatura digitada (confirme seu nome completo) <span className="text-red-700">*</span>
              </label>
              {values.responsavel.trim().length >= 5 && !values.assinaturaDigitada && (
                <button
                  type="button"
                  onClick={() => setField('assinaturaDigitada', values.responsavel.trim())}
                  className="text-xs font-medium text-[#14532D] hover:underline"
                >
                  Usar "{values.responsavel.trim()}"
                </button>
              )}
            </div>
            <input
              id="input-assinatura-digitada"
              type="text"
              value={values.assinaturaDigitada}
              onChange={(e) => setField('assinaturaDigitada', e.target.value)}
              placeholder="Digite seu nome completo exatamente como deseja assinar"
              className={`${inputBase} font-serif italic text-base ${
                errors.assinaturaDigitada ? 'border-red-500' : 'border-stone-300'
              }`}
            />
            {errors.assinaturaDigitada && (
              <p className="text-xs text-red-700">{errors.assinaturaDigitada}</p>
            )}
          </div>

          <div id="field-assinaturaDesenhada" className="space-y-2">
            <label className="block text-sm font-medium text-stone-800">
              Assinatura desenhada <span className="text-red-700">*</span>
            </label>
            <SignaturePad
              value={signaturePng}
              onChange={(url) => {
                setSignaturePng(url);
                if (url && errors.assinaturaDesenhada) {
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.assinaturaDesenhada;
                    return next;
                  });
                }
              }}
              hasError={Boolean(errors.assinaturaDesenhada)}
            />
            {errors.assinaturaDesenhada && (
              <p className="text-xs text-red-700">{errors.assinaturaDesenhada}</p>
            )}
          </div>

          {/* Transparent Device Audit Disclosure */}
          <div className="rounded-xl bg-stone-50 border border-stone-200 px-4 py-3 text-xs text-stone-600 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-medium text-stone-800">Registro técnico do aceite:</span>
            <span className="font-mono tabular-nums">Aparelho {devicePreview.id}</span>
            <span>·</span>
            <span>
              {devicePreview.tipo} ({devicePreview.sistema} / {devicePreview.navegador})
            </span>
            <span>·</span>
            <span className="font-mono tabular-nums">Tela {devicePreview.tela}</span>
            <span>·</span>
            <span>{devicePreview.fusoHorario}</span>
          </div>
        </div>

        {/* Submit Footer */}
        <div className="pt-6 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 bg-white border border-stone-300 rounded-xl hover:bg-stone-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Limpar campos
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2.5 px-7 py-3 text-sm font-semibold text-white bg-[#14532D] rounded-xl hover:bg-[#14532D]/90 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Registrando termo...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Assinar e Registrar Termo
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
};
