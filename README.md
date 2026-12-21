<p align="center"><img src="public/logo.svg" width="96" alt="Logo do Spyro"></p>
<h1 align="center">Spyro</h1>
<p align="center">Encontre as ofertas que estão escalando na Biblioteca de Anúncios do Facebook, direto do seu computador.</p>

![Tela inicial do Spyro](docs/tela-inicial.png)

## O que ele faz

- **Pesquisa** na Biblioteca de Anúncios em tempo real, por palavra e país.
- **Prioriza o assunto**: mostra primeiro quem tem a palavra no texto e oculta grandes marcas. Dá para mudar os dois na lateral.
- **Filtra** por dias no ar, formato, número de anúncios, WhatsApp, anunciante e status.
- **Ofertas Escaladas**: ranking das ofertas com mais anúncios ativos, separado por tipo.
- **Crescimento**: mede os anunciantes a cada dia e mostra quem está subindo ou caindo.
- **Swipe**: guarda anúncios com imagem e vídeo no seu computador.

## Como instalar (Windows)

1. Instale o **Node.js**, versão LTS: <https://nodejs.org/pt/download>
2. Nesta página, clique em **Code** e depois em **Download ZIP**.
3. Clique com o botão direito no ZIP e escolha **Extrair tudo**. Não abra o Spyro de dentro do ZIP.
4. Na pasta extraída, abra o arquivo **`iniciar.bat`**.

Na primeira vez ele leva alguns segundos para se preparar. Depois abre em <http://localhost:3777>. Deixe a janela preta aberta enquanto usar; para fechar o Spyro, feche a janela.

O Windows pode avisar que o arquivo veio da internet. Se você baixou desta página, clique em **Mais informações** e em **Executar assim mesmo**.

O Spyro usa o Google Chrome ou o Microsoft Edge, sem mostrar a janela. O Edge já vem no Windows.

## Como instalar (Mac)

1. Instale o **Node.js**, versão LTS: <https://nodejs.org/pt/download>
2. Instale o **Google Chrome**, se ainda não tiver. O Safari não funciona com o Spyro.
3. Nesta página, clique em **Code** e depois em **Download ZIP**. Abra o ZIP para extrair a pasta.
4. Na pasta, abra o arquivo **`iniciar.command`**.

Na primeira vez o Mac deve bloquear o arquivo, porque ele veio da internet. Se você baixou desta página, feche o aviso, abra **Ajustes do Sistema > Privacidade e Segurança**, desça até a mensagem sobre o `iniciar.command` e clique em **Abrir Mesmo Assim**. Se o Terminal pedir acesso à pasta, permita.

Se mesmo assim não abrir, abra o **Terminal**, digite `bash` e um espaço, arraste o `iniciar.command` para a janela e aperte Enter.

Depois ele abre em <http://localhost:3777>. Deixe a janela do Terminal aberta enquanto usar.

## Minerar sozinho todo dia (só Windows)

Abra `ligar-mineracao-diaria.bat` e escolha o horário. O computador precisa estar ligado, com você conectado ao Windows. Para parar, abra `desligar-mineracao-diaria.bat`. Se mudar a pasta de lugar, ligue de novo.

No Mac, a mineração roda quando você abre as **Ofertas Escaladas**, se a última tiver mais de 12 horas.

## Como atualizar

1. Feche o Spyro, baixe o ZIP novo e extraia em outra pasta.
2. Copie a pasta **`data`** da versão antiga para a nova. É nela que ficam suas palavras, seu histórico e seu Swipe.
3. Se usa a mineração diária, ligue de novo pela pasta nova.

## Seus dados

Tudo fica só no seu computador, na pasta `data`. O Spyro não tem conta nem servidor próprio: ele fala apenas com o Facebook.

## Problemas comuns

| O que aparece | O que fazer |
|---|---|
| "O Facebook não devolveu resultados" | Você pesquisou muito em pouco tempo. Espere alguns minutos. |
| "A porta 3777 já está em uso" | O Spyro já está aberto. Acesse <http://localhost:3777>. |
| O vídeo não toca | Os links do Facebook vencem em alguns dias. Refaça a busca. |

O Spyro lê páginas públicas da Biblioteca de Anúncios e não tem ligação com a Meta. Se o Facebook mudar a página, a busca pode parar até sair uma atualização. Use os anúncios como referência, sem copiar textos, imagens ou marcas.

## Para desenvolvedores

`npm ci`, `npm start` e `npm test`. A porta pode ser trocada com a variável `PORT`.
