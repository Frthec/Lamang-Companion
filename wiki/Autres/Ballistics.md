# Ballistics

![Icon-boilerplate.png](../images/Icon-boilerplate.png)

Ils jouent un grand rôle dans les combats de feu et déterminent souvent le résultat. Choisir l'arme, les munitions et les engins appropriés est l'une des parties les plus importantes dans la victoire des combats de fusils.

## Flight ballistics
Le vol à la balle est simulé de façon réaliste dans Gray Zone Warfare. Les balles ont de la vitesse, sont affectées par la gravité et la friction de l'air et peuvent pénétrer ou ricochet en frappant des objets. Les caractéristiques de vol spécifiques d'une balle sont déterminées par le type de munitions, et la probabilité qu'une balles pénètre ou ricochete hors d'un objet est déterminée par le matériau de l'objet et par le genre de balle. Les balles perdent à la fois endommagement et puissance de pénétration car elles perdent de la vitesse de frottement de l'air sur de longues distances.

## Armure et pénétration
### Niveau de protection NIJ
Gray Zone Warfare utilise le [https://en.wikipedia.org/wiki/List_of_body_armor_performance_standards#NIJ_armor_standard_(United_States) système américain NIJ], le niveau de protection est lié à la façon dont le gilet protège de la pénétration des balles. Lors de l'inspection d'un gilet, en haut à gauche de l ́image de prévisualisation, vous pouvez voir où le gilet a des plaques. Les emplacements de ces plaques sont importants, ce sont là où vous êtes protégé de la pénétration.

**Les niveaux de folowing sont triés par ordre d'efficacité (Worst to Best)**
I, IIA, IIa+, IIIA, IIIa+ et III, III+ et

## Armor materials
La durabilité de l'armure ne change pas la performance de l ́armure. Mais le matériau de l`armure importe beaucoup.
{| class="sortable fandom-table"
!Material
!Resistance
|-
|UHMWPE
|Low resistance
|-
|Ceramic
|Medium resistance
|-
|Steel
|Higher resistance
|}

## Angles et ricochets
L'angle d'impact n'a aucun effet sur l'armure, sauf pour les casques, dont les balles peuvent ricocheter. Si une balle frappe un casque dans une certaine plage d'angles, le tour a une chance de ricochet déterminé par la profondeur de l'angle.

## Ammo et diagramme de pénétration
### How to read
Les cotes de pénétration ci-dessous sont dérivées de la classe d'armure maximale efficace de chaque ronde. Les cotes reflètent les distances d'engagement typiques.
{|class="wikitable"
! colspan="2" |Effectiveness level
!Explanation
|-
| 
| style="background-color:#b3242580;" | Pointless
| rowspan="1" |Can't penetrate in any reasonable amount of hits
|-
| 
| style="background-color:#EB6C0D80;" | Magdump only
| rowspan="1" |Has a very low or no penetration chance initially and very slowly gains chance
|-
| 
| style="background-color:#00990080;" | Usually ignores
| rowspan="1" |Initially penetrates >80% of the time.
|}

#### Denotation notes
**S La ronde des notes est subsonique**
**T Denotes Round est un traceur**

Tous =
{| class="wikitable sortable stickyheader"
! rowspan="2" |Caliber
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| rowspan="9" | 5.56x45mm NATO || 5.56x45mm SP || 930 m/s || -3 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm HPBT || 861 m/s || -3 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm FMJ || 880 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm Tracer (M856)T || 917 m/s || -3 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm M193 || 1006 m/s || +2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm AP (M855) || 920 m/s || +2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm Tracer (M856A1)T || 945 m/s || -4 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm AP (M855A1) || 970 m/s || +7 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm AP (M995) || 1030 m/s || +5 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="9" | 5.45x39mm || 5.45x39mm WOLF || 840 m/s || -2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm US (7U1) || 303 m/s || -6 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm HP || 880 m/s || -6 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm FMJ || 855 m/s ||  || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm PS (7N6) || 900 m/s || -2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm BT (7BT4) || 915 m/s || +2 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm PP (7N10) || 870 m/s || +2 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm BP (7N22) || 860 m/s || +1 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm BS (7N24) || 840 m/s || +6 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="7" | 7.62x39mm || 7.62x39mm SP || 743 m/s || -2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm US || 310 m/s || -6 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm Tracer (57-N-231P) || 725 m/s || -3 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm PS (57-N-231C) || 725 m/s || +1 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm BP (7N23) || 740 m/s || +2 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm FMJ || 738 m/s || -6 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm PP (7N27) || 740 m/s || +1 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="5" | .300 AAC Blackout || .300 AAC Blackout SubsonicS || 310 m/s || -6 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .300 AAC Blackout FMJ || 633 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .300 AAC Blackout V-MAX || 724 m/s || +2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| .300 AAC Blackout CQ || 853 m/s || +1 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| .300 AAC Blackout AP || 725 m/s || +4 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="5" | 7.62x51mm NATO || 7.62x51mm FMJ (M80) || 817 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x51mm HPBT || 800 m/s || +4 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x51mm FMJ (M80A1) || 835 m/s || +3 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x51mm Tracer (M62) || 820 m/s || -4 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x51mm AP (M61) || 838 m/s || +4 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="4" | 7.62x54mmR || 7.62x54R LPS (57-N-323S) || 828 m/s || +1 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x54R Tracer (T-46M)T || 830 m/s || -3 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x54R Sniper Round (7N1) || 830 m/s || +5 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x54R AP (7N13) || 828 m/s || +2 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="5" | 9x19mm || 9x19mm FMJ || 390 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 9x19mm HP || 377 m/s || -3 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 9x19mm TracerT || 342 m/s || -4 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 9x19mm Xtreme Penetrator P+ || 381 m/s || +2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 9x19mm Libra Snail || 700 m/s ||  || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="5" | 4.6x30mm HK || 4.6x30mm Subsonic SXS || 290 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 4.6x30mm FMJ SX || 620 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 4.6x30mm Action SX || 690 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 4.6x30mm AP SX || 680 m/s ||  || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 4.6x30mm V-MAX || 640 m/s ||  || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="4" | .45 ACP || .45 ACP JHP +P || 290 m/s || -2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .45 ACP FMJ || 260 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .45 ACP Hydra-Shok || 274 m/s ||  || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| .45 ACP AP || 450 m/s ||  || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="3" | 7.62x25mm Tokarev || FMJ || 430 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| PT || 415 m/s || -2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| Pst || 430 m/s || -2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="3" | 7.65mm Browning || 7.65 Browning JHP || 276 m/s || -4 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.65 Browning FMJ || 318 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.65 Browning Xtreme Defender || 290 m/s || -2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="4" | 12 Gauge || 12GA 00 Buckshot || 370 m/s || +38 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 12GA FC 00 Buckshot || 349 m/s || +27 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 12GA Slug || 420 m/s || +42 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 12GA SST Sabot Slug || 609 m/s || +50 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| rowspan="4" | .222 Remington || .222 Remington SP || 970 m/s || -5 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .222 Remington FMJ || 970 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .222 Remington HP || 966 m/s || -2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| .222 Remington VMax || 1020 m/s || +7 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
5.56x45mm OTAN=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| 5.56x45mm SP || 930 m/s || -3 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm HPBT || 861 m/s || -3 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm FMJ || 880 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm Tracer (M856)T || 917 m/s || -3 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm M193 || 1006 m/s || +2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm AP (M855) || 920 m/s || +2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm Tracer (M856A1)T || 945 m/s || -4 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm AP (M855A1) || 970 m/s || +7 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.56x45mm AP (M995) || 1030 m/s || +5 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
5.45x39mm=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| 5.45x39mm WOLF || 840 m/s || -2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm US (7U1) || 303 m/s || -6 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm HP || 880 m/s || -6 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm FMJ || 855 m/s ||  || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm PS (7N6) || 900 m/s || -2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm BT (7BT4) || 915 m/s || +2 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm PP (7N10) || 870 m/s || +2 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm BP (7N22) || 860 m/s || +1 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 5.45x39mm BS (7N24) || 840 m/s || +6 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
7.62x39mm=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| 7.62x39mm SP || 743 m/s || -2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm US || 310 m/s || -6 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm Tracer (57-N-231P) || 725 m/s || -3 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm PS (57-N-231C) || 725 m/s || +1 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm BP (7N23) || 740 m/s || +2 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm FMJ || 738 m/s || -6 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x39mm PP (7N27) || 740 m/s || +1 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
.300 AAC Blackout=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| .300 AAC Blackout SubsonicS || 310 m/s || -6 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .300 AAC Blackout FMJ || 633 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .300 AAC Blackout V-MAX || 724 m/s || +2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| .300 AAC Blackout CQ || 853 m/s || +1 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| .300 AAC Blackout AP || 725 m/s || +4 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
OTAN = 7,62x51mm
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| 7.62x51mm FMJ (M80) || 817 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x51mm HPBT || 800 m/s || +4 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x51mm FMJ (M80A1) || 835 m/s || +3 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x51mm Tracer (M62) || 820 m/s || -4 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x51mm AP (M61) || 838 m/s || +4 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
7.62x54mmR=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| 7.62x54R LPS (57-N-323S) || 828 m/s || +1 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x54R Tracer (T-46M)T || 830 m/s || -3 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x54R Sniper Round (7N1) || 830 m/s || +5 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.62x54R AP (7N13) || 828 m/s || +2 || -100 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
9x19mm=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| 9x19mm FMJ || 390 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 9x19mm HP || 377 m/s || -3 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 9x19mm TracerT || 342 m/s || -4 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 9x19mm Xtreme Penetrator P+ || 381 m/s || +2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 9x19mm Libra Snail || 700 m/s ||  || -40 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
4,6x30mm HK=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| 4.6x30mm Subsonic SXS || 290 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 4.6x30mm FMJ SX || 620 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 4.6x30mm Action SX || 690 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 4.6x30mm AP SX || 680 m/s ||  || -40 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 4.6x30mm V-MAX || 640 m/s ||  || -15 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
.45 ACP=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| .45 ACP JHP +P || 290 m/s || -2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .45 ACP FMJ || 260 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .45 ACP Hydra-Shok || 274 m/s ||  || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| .45 ACP AP || 450 m/s ||  || -40 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
7,62x25mm Tokarev=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| FMJ || 430 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| PT || 415 m/s || -2 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| Pst || 430 m/s || -2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
7.65mm Browning=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| 7.65 Browning JHP || 276 m/s || -4 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.65 Browning FMJ || 318 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 7.65 Browning Xtreme Defender || 290 m/s || -2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
12 Gauge=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| 12GA 00 Buckshot || 370 m/s || +38 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| 12GA FC 00 Buckshot || 349 m/s || +27 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 12GA Slug || 420 m/s || +42 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| 12GA SST Sabot Slug || 609 m/s || +50 || -40 ||  ||  ||  ||  ||  ||  ||  || 
|}
|-|
.222 Remington=
{| class="wikitable sortable"
! rowspan="2" |Name
! rowspan="2" |Speedm/s
! rowspan="2" |Acc Mod
! rowspan="2" |Dur Mod %
! colspan="8" |Bullet effectiveness against armor class
|-
!I
!IIA
!IIA+
!IIIA
!IIIA+
!III
!III+
!III++
|-
| .222 Remington SP || 970 m/s || -5 ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .222 Remington FMJ || 970 m/s ||  ||  ||  ||  ||  ||  ||  ||  ||  || 
|-
| .222 Remington HP || 966 m/s || -2 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|-
| .222 Remington VMax || 1020 m/s || +7 || -15 ||  ||  ||  ||  ||  ||  ||  || 
|}
