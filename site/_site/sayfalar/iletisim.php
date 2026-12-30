<section class="ilet"><div class="ic"><div class="sol"><h1><?= e($c['anasayfa']['son_baslik']) ?></h1><p class="buyuk"><?= e($c['anasayfa']['son_alt']) ?></p>
<?php if ($g['whatsapp']): ?><p class="dgl"><a class="dg koyu" href="<?= e(wa($c)) ?>"><?= ikon('wa') ?>WhatsApp'tan yazın</a></p><?php endif ?>
<ul class="kanal"><?php if ($g['telefon']): ?><li><a href="tel:<?= e(preg_replace('/[^0-9+]/', '', $g['telefon'])) ?>"><?= e($g['telefon']) ?></a></li><?php endif ?><?php if ($g['eposta']): ?><li><a href="mailto:<?= e($g['eposta']) ?>"><?= e($g['eposta']) ?></a></li><?php endif ?><?php if ($g['adres']): ?><li><?= e($g['adres']) ?></li><?php endif ?></ul></div>
<form id="form" novalidate><label>Adınız<input name="name" autocomplete="name" maxlength="80" required></label>
<div class="yy"><label>Telefon<input name="phone" type="tel" autocomplete="tel" maxlength="30"></label><label>E-posta<input name="email" type="email" autocomplete="email" maxlength="190"></label></div>
<label>Hangi iş için?<select name="topic"><option value="">Seçin</option><?php foreach (array_merge(array_column(gorunen($c['cozumler']['liste']), 'ad'), $c['cozumler']['diger'], ['Mobil uygulama', 'Başka bir iş']) as $t): ?><option><?= e($t) ?></option><?php endforeach ?></select></label>
<label>Ne yaptırmak istiyorsunuz?<textarea name="text" rows="5" maxlength="4000" required></textarea></label>
<label class="gizli" aria-hidden="true">Boş bırakın<input name="website" tabindex="-1" autocomplete="off"></label>
<p class="kucuk">Bilgileriniz yalnız talebinizi cevaplamak için kullanılır. <?php if (bul($c['sayfalar']['liste'], 'gizlilik')): ?><a href="/sayfa/gizlilik/">Aydınlatma metni</a><?php endif ?></p>
<p class="durum" role="alert"></p><button class="dg koyu" type="submit">Mesajı gönderin</button><noscript><p>Form için tarayıcınızda JavaScript açık olmalı. WhatsApp ya da e-posta ile de yazabilirsiniz.</p></noscript></form></div></section>
<?php if (gorunen($c['sss']['liste'])): ?><section class="blok"><div class="ic iki"><div class="bas"><h2>Merak edilenler</h2></div><?php require __DIR__ . '/../sss.php' ?></div></section><?php endif ?>
