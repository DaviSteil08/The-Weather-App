# Clima — previsão para o seu dia

Aplicação web de previsão do tempo com uma interface azul em glassmorphism, animações leves que acompanham as condições e consulta de cidades por nome ou geolocalização.

## Demonstração

https://davisteil08.github.io/The-Weather-App/

## Funcionalidades

- Busca de cidades com sugestões e seleção de resultados.
- Condições atuais, sensação térmica, máximas e mínimas do dia.
- Previsões para as próximas horas e para sete dias.
- Umidade, vento, chance de chuva, nebulosidade, UV, nascer e pôr do sol, pressão e qualidade do ar quando disponível.
- Favoritos guardados neste navegador, inclusive após atualizar a página.
- Efeitos visuais de sol, chuva, neve e céu noturno em Canvas, suspensos quando a aba fica oculta.

## Dados e privacidade

Os dados de clima, geocodificação e qualidade do ar vêm dos serviços públicos da [Open-Meteo](https://open-meteo.com/). Não é necessária chave de API. A localização do dispositivo só é consultada após a permissão do navegador. Favoritos ficam no `localStorage` do próprio navegador.

## Tecnologias

HTML5, CSS3, JavaScript, Canvas API, `fetch`, Geolocation API e `localStorage`.

## Executar localmente

```bash
git clone https://github.com/DaviSteil08/The-Weather-App.git
cd The-Weather-App
python -m http.server 8000
```

Abra http://localhost:8000 e mantenha a conexão com a internet para consultar os serviços meteorológicos. A geolocalização requer HTTPS ou `localhost`; a busca manual funciona sem conceder localização.

## Correção de horários

O serviço fornece horários locais no fuso da cidade consultada. O app usa esses horários diretamente na previsão e não os converte pelo fuso do dispositivo, evitando deslocamentos em cidades de outros fusos.

## Autor

Davi Steil · [GitHub](https://github.com/DaviSteil08) · [LinkedIn](https://www.linkedin.com/in/davi-steil-8a3026309)
