"use client";

import Header from "@/components/Header";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Header />

      <main className="max-w-3xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-slate-900 mb-8">
          このサイトについて
        </h1>

        <div className="space-y-8">
          {/* サイト概要 */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-4">私たちの思い</h2>
            <div className="space-y-4 text-slate-600 leading-relaxed">
              <p>
                日本の国家予算は、私たちの税金と国債によって成り立っています。
                毎年1月から3月にかけて国会で審議され、成立したこの予算は、
                各省庁や自治体を通じて民間企業へと流れ、公共事業、システム開発、
                調査研究、物品調達など、多岐にわたる形で社会に還元されます。
              </p>
              <p>
                国が民間の力を借りて社会を動かすこと自体は、必要な経済活動です。
                しかし、その巨額の資金が「どの企業に」「いくら」流れているのか、
                全体像を把握できる場所はこれまで存在しませんでした。
              </p>
              <p>
                政府公開情報は確かに存在します。しかし、それらはあらゆる場所に散らばり、
                決して一箇所にはまとまっていません。各省庁のサイトに点在する「PDFの山」を
                横断しようとしても、データ形式すら統一されていないのが現実です。
                膨大な情報が分断されたまま放置されているため、事実上の検証が不可能——これが現状の課題でした。
              </p>
              <p>
                GYOSEI NYUSATSUは、この課題を解決するために生まれました。
                散在する契約情報を収集・構造化し、誰もが直感的に理解できる形で可視化する。
                これにより、単なる受注額だけでなく、特定の企業と省庁の間に潜む
                「不自然な集中」までもが一目で把握できるようになります。
              </p>
              <p>
                お金の流れを透明にすることで、行政と企業の適切な関係性を守り、
                より建設的な議論の土台を作りたい。このサイトが、納税者である皆様にとって、
                政府調達への理解を深める一助となることを願っています。
              </p>
            </div>
          </section>

          {/* データソース */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-4">データソース</h2>
            <p className="text-slate-600 leading-relaxed">
              本サイトで使用しているデータは、以下の公開情報をもとにしています。
            </p>
            <ul className="mt-4 space-y-2 text-slate-600">
              <li className="flex items-start gap-2">
                <span className="text-slate-400 mt-1">•</span>
                <span>
                  <a
                    href="https://www.p-portal.go.jp/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-900 underline hover:text-slate-600"
                  >
                    調達ポータル（政府調達情報）
                  </a>
                  - 各府省の調達情報を一括検索できる政府公式サイト
                </span>
              </li>
            </ul>
            <p className="text-slate-500 text-sm mt-4">
              データは定期的に更新していますが、最新の情報については公式サイトをご確認ください。
            </p>
          </section>

          {/* 機能 */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-4">主な機能</h2>
            <ul className="space-y-3 text-slate-600">
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-bold text-slate-600">1</span>
                </div>
                <div>
                  <span className="font-medium text-slate-900">企業検索</span>
                  <p className="text-sm mt-0.5">企業名で検索し、受注履歴や取引省庁を確認</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-bold text-slate-600">2</span>
                </div>
                <div>
                  <span className="font-medium text-slate-900">省庁別分析</span>
                  <p className="text-sm mt-0.5">各省庁の発注額・件数をランキング表示</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-bold text-slate-600">3</span>
                </div>
                <div>
                  <span className="font-medium text-slate-900">入札方式分析</span>
                  <p className="text-sm mt-0.5">一般競争入札・随意契約などの内訳を可視化</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-bold text-slate-600">4</span>
                </div>
                <div>
                  <span className="font-medium text-slate-900">資金フロー</span>
                  <p className="text-sm mt-0.5">省庁から企業への契約金額の流れをサンキーダイアグラムで表示</p>
                </div>
              </li>
            </ul>
          </section>

          {/* 注意事項 */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-4">注意事項</h2>
            <ul className="space-y-2 text-slate-600 text-sm">
              <li className="flex items-start gap-2">
                <span className="text-slate-400 mt-0.5">•</span>
                <span>
                  本サイトの情報は、公開データをもとに作成したものであり、
                  正確性・完全性を保証するものではありません。
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-slate-400 mt-0.5">•</span>
                <span>
                  契約金額は公表されている落札金額等であり、
                  最終的な支払金額とは異なる場合があります。
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-slate-400 mt-0.5">•</span>
                <span>
                  本サイトの利用により生じた損害について、
                  運営者は一切の責任を負いません。
                </span>
              </li>
            </ul>
          </section>

          {/* お問い合わせ */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-4">お問い合わせ</h2>
            <p className="text-slate-600 text-sm">
              データの誤りや機能改善のご要望などがございましたら、
              お気軽にご連絡ください。
            </p>
            {/* TODO: 連絡先を追加 */}
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <p className="text-xs text-slate-500 text-center">
            データソース: 調達ポータル（政府調達情報）
          </p>
        </div>
      </footer>
    </div>
  );
}
