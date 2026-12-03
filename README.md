# TrabalhoJusto v0.5.0

Verificação aritmética de recibos portugueses, sem contas.

## Desenvolvimento e Vercel

Deploy estático (Other), sem build nem variáveis. Localmente: python -m http.server 8000. A leitura usa PDF.js e Tesseract.js com versões fixadas via jsDelivr; os dados de idioma OCR são obtidos de tessdata.projectnaptha.com. É necessária ligação à internet para carregar estas dependências. Os documentos são processados localmente e não são enviados pela aplicação. Não há armazenamento de recibos nem analytics.

## Utilização

Carregar PDF, JPG ou PNG até 15 MB, PDF até 8 páginas. Confirmar todos os campos reconhecidos e completar os restantes. O OCR e o reconhecimento de linhas são experimentais. Não assume validade fiscal ou laboral. PDFs protegidos, formatos complexos e imagens ilegíveis podem falhar. 

Alimentação: indicar o total de subsídio nos abonos, escolher numerário, cartão ou misto; não duplicar a carga do cartão nos descontos. Selecionar se o líquido a comparar inclui cartão ou apenas dinheiro. Os resultados mostram ambos os valores.

## Roadmap

Testar com recibos anonimizados de diferentes softwares; acrescentar regras legais versionadas; comparador de propostas; contas apenas após validação.

## Novidades v0.3

Rubricas editáveis, período, quantidade e valor unitário opcionais, incidência fiscal manual, identificação experimental de subsídios e descontos, linhas desconhecidas para revisão, comparação opcional e relatório de discrepâncias. Não valida IRS nem Segurança Social legalmente; as classificações fiscais não alteram a aritmética. Quantidades e valores unitários não são inferidos automaticamente.

## v0.5

Análise rápida por omissão; análise avançada opcional. Comparação de horas extraordinárias (arts. 268 e 271 CT), subsídios de férias e Natal (arts. 263 e 264 CT) com bases e frações confirmadas manualmente. Não determina automaticamente direitos, antiguidade, convenções coletivas ou valores devidos na cessação. Motor fiscal v0.4 experimental, não certificado. Sem contas nem armazenamento. As verificações não alteram a reconciliação aritmética original.
