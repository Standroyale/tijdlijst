// Tijdlijst – two slowly gliding rows of paintings, each sorted by year like a real timeline.
{
const kaarten = KAARTEN.slice().sort(() => Math.random() - .5);
const rij = (lijst) => {
  const html = lijst.sort((a, b) => a.j - b.j).map(k =>
    `<figure class="tegel"><img src="img/klein/${k.id}.jpg" alt="" decoding="async"><figcaption>${k.j}</figcaption></figure>`).join('');
  return html + html;                     // twice, so the loop is seamless
};
document.getElementById('spoor1').innerHTML = rij(kaarten.slice(0, 16));
document.getElementById('spoor2').innerHTML = rij(kaarten.slice(16, 32));
}
