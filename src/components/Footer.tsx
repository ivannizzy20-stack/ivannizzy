import React from 'react';
import {
  Instagram,
  Youtube,
  Facebook,
  Linkedin,
  MessageCircle,
  MapPin,
  Clock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { ProductCategory } from '../types';

interface FooterProps {
  onSelectCategory: (cat: 'all' | ProductCategory) => void;
  onOpenAuth: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onSelectCategory,
  onOpenAuth,
}) => {
  const scrollToCatalog = (cat: 'all' | ProductCategory) => {
    onSelectCategory(cat);
    const el = document.getElementById('catalogo');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const socialLinks = [
    {
      name: 'Instagram',
      handle: '@oficinaautoscanner',
      href: 'https://www.instagram.com/',
      icon: Instagram,
    },
    {
      name: 'YouTube',
      handle: 'Oficina auto Scanner Lab',
      href: 'https://www.youtube.com/',
      icon: Youtube,
    },
    {
      name: 'WhatsApp Técnico',
      handle: '+258 87 581 7598',
      href: 'https://wa.me/258875817598',
      icon: MessageCircle,
    },
    {
      name: 'Facebook',
      handle: '/oficinaautoscanner',
      href: 'https://www.facebook.com/',
      icon: Facebook,
    },
    {
      name: 'LinkedIn',
      handle: 'Oficina auto Scanner',
      href: 'https://www.linkedin.com/',
      icon: Linkedin,
    },
  ];

  return (
    <>
      <section id="oficina" className="bg-zinc-50 border-b border-zinc-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium uppercase tracking-widest text-zinc-500 mb-2">
                Engenharia & Suporte
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-zinc-950 text-balance mb-4">
                Precisão de bancada do diagnóstico à reposição.
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed mb-6">
                A Oficina auto Scanner atende centros automotivos, mecânicos independentes e
                entusiastas exigentes em todo Moçambique. Cada scanner é entregue atualizado e
                cada peça passa por conferência técnica antes do envio.
              </p>
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-900">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Garantia técnica e suporte pós-venda especializado</span>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="border border-zinc-200 bg-white p-6">
                <span className="font-mono text-2xl font-bold text-zinc-950 tabular-nums block mb-2">
                  24 meses
                </span>
                <h3 className="text-sm font-semibold text-zinc-950 mb-1">
                  Garantia em Scanners
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Cobertura completa contra defeitos de hardware e suporte para atualização de software.
                </p>
              </div>
              <div className="border border-zinc-200 bg-white p-6">
                <span className="font-mono text-2xl font-bold text-zinc-950 tabular-nums block mb-2">
                  5% OFF
                </span>
                <h3 className="text-sm font-semibold text-zinc-950 mb-1">
                  M-Pesa e e-Mola
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Pagamento móvel rápido em Meticais (MT) com prioridade na expedição.
                </p>
              </div>
              <div className="border border-zinc-200 bg-white p-6">
                <span className="font-mono text-2xl font-bold text-zinc-950 tabular-nums block mb-2">
                  12x
                </span>
                <h3 className="text-sm font-semibold text-zinc-950 mb-1">
                  Cartão ou Transferência
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Checkout criptografado sem armazenamento de dados sensíveis do cartão.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer id="contato" className="bg-zinc-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-zinc-800">
            <div className="md:col-span-4">
              <span className="font-display text-xl font-bold tracking-tight text-white block mb-3">
                Oficina auto Scanner
              </span>
              <p className="text-sm text-zinc-400 leading-relaxed max-w-sm mb-5">
                Especialistas em equipamentos de diagnóstico eletrônico veicular e peças
                automotivas de alta durabilidade em Moçambique.
              </p>
              <div className="space-y-2 text-xs text-zinc-400">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-zinc-300 shrink-0" />
                  <span>Pemba, Cabo Delgado — Moçambique</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-zinc-300 shrink-0" />
                  <span>Seg. a Sex., 08h00 às 17h30</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-zinc-300 shrink-0" />
                  <span>contato@oficinaautoscanner.co.mz</span>
                </div>
              </div>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-400 mb-4">
                Navegação
              </h3>
              <ul className="space-y-2.5 text-sm text-zinc-300">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToCatalog('all')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Catálogo Completo
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToCatalog('scanner')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Scanners Automotivos
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToCatalog('part')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Peças Automotivas
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Login e Cadastro
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-5">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-400 mb-4">
                Redes Sociais e Atendimento
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {socialLinks.map((social) => {
                  const Icon = social.icon;
                  return (
                    <a
                      key={social.name}
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-900 hover:border-zinc-600 transition-colors"
                    >
                      <Icon className="w-4 h-4 text-white shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-xs font-semibold text-white truncate">
                          {social.name}
                        </span>
                        <span className="block text-xs text-zinc-400 truncate">
                          {social.handle}
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
            <p>© {new Date().getFullYear()} Oficina auto Scanner · Pemba, Cabo Delgado — Moçambique.</p>
            <p>Preços em Meticais (MT) · Pagamentos protegidos</p>
          </div>
        </div>
      </footer>
    </>
  );
};
