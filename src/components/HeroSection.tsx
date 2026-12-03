import React from 'react';
import { ArrowRight, ShieldCheck, Truck, Cpu, Wrench } from 'lucide-react';
import { HERO_WORKSHOP_IMAGE } from '../data/seedCatalog';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  onExploreCatalog: () => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onExploreCatalog,
  onOpenAuth,
  onOpenAdmin,
}) => {
  const { currentUser, isAdmin } = useStore();

  return (
    <section id="inicio" className="bg-zinc-950 text-white border-b border-zinc-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-stretch">
          {/* Left Narrative Column */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-[11px] sm:text-xs font-medium tracking-widest uppercase text-zinc-400 mb-3 sm:mb-4">
              Diagnóstico Eletrônico · Peças Originais · Moçambique
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight leading-[1.08] text-white text-balance mb-4 sm:mb-6">
              Scanners automotivos e peças de precisão para oficinas exigentes.
            </h1>
            <p className="text-base sm:text-lg text-zinc-300 leading-relaxed max-w-xl mb-8">
              Equipamentos bidirecionais OBD2, interfaces CAN-FD e componentes mecânicos
              selecionados com garantia, preços em Meticais (MT) e pagamento protegido.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-white text-zinc-950 text-sm font-semibold hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explorar Catálogo</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {isAdmin ? (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-2 px-6 py-3.5 border border-zinc-700 text-white text-sm font-medium hover:bg-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Adicionar Produtos (Admin)</span>
                </button>
              ) : (
                !currentUser && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="inline-flex items-center gap-2 px-6 py-3.5 border border-zinc-700 text-white text-sm font-medium hover:bg-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Entrar ou Cadastrar</span>
                  </button>
                )
              )}
            </div>
          </div>

          {/* Right Media Column */}
          <div className="lg:col-span-6 relative min-h-[260px] sm:min-h-[340px] border border-zinc-800 bg-white overflow-hidden flex flex-col">
            <div className="flex-1 flex items-center justify-center p-4 sm:p-6 bg-white">
              <ResilientImage
                src={HERO_WORKSHOP_IMAGE}
                alt="Oficina auto Scanner LDA — Scanner diagnóstico automotivo conectado em oficina moderna"
                category="scanner"
                className="w-full max-h-[280px] sm:max-h-[320px] object-contain"
              />
            </div>
            <div className="bg-zinc-950 border-t border-zinc-800 px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-zinc-200">
              <span>Linha Profissional OBD2 / CAN-FD</span>
              <span className="font-mono tabular-nums">Preços em Meticais (MT)</span>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Capability Strip */}
        <div className="mt-12 pt-8 border-t border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-start gap-3">
            <Cpu className="w-5 h-5 text-white shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-white">Telemetria Bidirecional</h2>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Leitura ECU, testes ativos de atuadores e suporte DoIP / J1939.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Wrench className="w-5 h-5 text-white shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-white">Peças Certificadas</h2>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Sensores, bicos injetores, travões e sobrealimentação testados.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-white shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-white">Entrega em Moçambique</h2>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Envio frete para Pemba e províncias acima de 25.000,00 MT.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-white shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-white">Checkout Seguro</h2>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                M-Pesa e e-Mola com 5% de desconto, cartão ou transferência.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
