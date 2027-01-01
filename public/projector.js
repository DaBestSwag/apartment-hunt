// "Projector" tab: projectors under $1,000 in three lists. Bedroom INT goes by picture quality in a dark room; the two EXT lists are for the backyard and go by brightness on the screen you choose.
// Stars and projectors added by hand are in the site's shared edits as edits.projector: { (an added screen or mount has t: 'screen' or 'mount' in its JSON) "s:<id>": '1' or '0' (text, the Worker refuses numbers; nothing saved yet = STARRED below), "p:<id>": JSON text of a projector (null = deleted) }.
// How you look at it (sort, INT and EXT screen sizes, string lights) stays on this device.
// The built-in list comes from research done on CHECKED. To update one, change it here.
import { MORE } from './projector-more.js';
import { LAG } from './projector-lag.js';
import { COLOR } from './projector-color.js';
import { FILL } from './projector-fill.js';
import { ALIGN } from './projector-align.js';
import { nameFromUrl, filled } from './projector-add.js';
const CHECKED = 'December 27, 2026', MAX = 1000;
const eb = (q) => 'https://www.ebay.com/sch/i.html?_nkw=' + q, fb = (q) => 'https://www.facebook.com/marketplace/nyc/search/?query=' + q, bh = (p) => 'https://www.bhphotovideo.com/c/product/' + p, az = (p) => 'https://www.amazon.com/dp/' + p, cl = (p) => 'https://www.craigslist.org/view/d/' + p, pc = (p) => 'https://www.projectorcentral.com/' + p;
// k: bed, long or short (KINDS). The columns come from SPEC below.
// p: lowest price seen, new or used (what "Lowest price" sorts by). d: feet back for a 150″ picture, nearest and farthest.
// l: lumens the bars go by: ANSI whenever there is an ANSI number, and movie mode when it was tested. lt: ANSI or ISO, and where that number is from, claim: 1 = the maker's number, not a test. col: color, con: contrast.
// buy: [store and price, link, 1 = the page was opened and the price was right on CHECKED]. src: [name, link] of where the numbers are from.
const LIST = [
  { id: 'vw285', k: 'bed', n: 'Sony VPL-VW285ES', y: 2017, best: 'My pick for picture quality', p: 849, d: [14.8, 30.4], l: 1304, lt: 'ANSI, tested, movie mode', col: 'Close to all of Rec.709, and 80% or more of P3 at full brightness, tested', con: '5,025:1 in one lab, over 14,000:1 in another test. Sony gives no number', note: 'The seller’s photo of the menu shows 306 hours on the bulb. That seller takes no returns, so you’d only have eBay’s money-back guarantee. The second one is 45 miles away in Westport, so you could see it running first, but that seller has no ratings yet. It weighs 31 lb.',
    buy: [['eBay, $849 with 306 hours', 'https://www.ebay.com/itm/198865519261', 1], ['eBay, $850, 1,400 hours', 'https://www.ebay.com/itm/860001291245', 1], ['eBay, all used', eb('sony+vpl-vw285es&LH_BIN=1&_sop=15&_udlo=600')]], src: [['Specs', pc('Sony-VPL-VW285ES.htm')], ['Brightness test', pc('sony-vpl-vw285es-4k-projector-review.htm')], ['Contrast test', 'https://www.soundandvision.com/content/sony-vpl-vw285es-lcos-projector-review-test-bench'], ['Second contrast test', 'https://www.avsforum.com/threads/review-sony-vpl-vw285es-4k-hdr-projector.3163913/']] },
  { id: 'vw350', k: 'bed', n: 'Sony VPL-VW350ES', y: 2015, best: 'Safest to return', p: 776, d: [15, 30.8], l: 1370, lt: 'Tested, movie mode. The test doesn’t say ANSI', col: 'Close to all of Rec.709 in a test. Not made for P3', con: '6,217:1 with contrast boost on, 5,340:1 with it off, tested', note: 'Free returns for 30 days, from a store with 99.6% good ratings. Ask how many hours are on it. I couldn’t confirm that it plays HDR. It weighs 31 lb.',
    buy: [['eBay, $776 with free returns', 'https://www.ebay.com/itm/820049036555', 1], ['eBay, all used', eb('sony+vpl-vw350es&LH_BIN=1&_sop=15&_udlo=500')]], src: [['Specs', pc('Sony-VPL-VW350ES.htm')], ['Brightness and color test', pc('sony-vw350-projector-review.htm')], ['Contrast test', 'https://www.soundandvision.com/content/sony-vpl-vw350es-4k-sxrd-projector-review-test-bench']] },
  { id: 'e5040', k: 'bed', n: 'Epson Home Cinema 5040UB', y: 2016, best: 'Wide color', p: 795, d: [14.7, 30.9], l: 1100, lt: 'ANSI, tested, movie mode. 3,527 at most', col: 'All of Rec.709 and P3 in one review, with no percentages', con: '6,700:1, a lab result quoted on a forum. The maker says 1,000,000:1', note: 'The $850 one has an almost new bulb, ships free and has free 30-day returns, the seller says. Cheaper ones are for parts, pickup only, or have a tint. It weighs 24 lb.',
    buy: [['eBay, $850 with low lamp hours', 'https://www.ebay.com/itm/138016730281', 1], ['eBay, all used', eb('epson+5040ub&LH_BIN=1&_sop=15&_udlo=400&_udhi=1000'), 1], ['Facebook', fb('epson%205040ub')]], src: [['Lab test', pc('epson-5040ub-review.htm')], ['Contrast', 'https://www.avsforum.com/threads/sony-vpl-hw65es-or-epson-hc-5040ub.2978070/'], ['Epson’s page', 'https://epson.com/For-Home/Projectors/Home-Cinema/Home-Cinema-5040UB-3LCD-Projector-with-4K-Enhancement-and-HDR/p/V11H713020']] },
  { id: 'hw45', k: 'bed', n: 'Sony VPL-HW45ES', y: 2016, best: 'Best value', p: 415, d: [14.8, 23.5], l: 1371, lt: 'ANSI, tested, movie mode. 1,831 at most', col: 'Close to all of Rec.709 in tests, no % given', con: '4,276 to 6,367:1 depending on the settings, tested', note: 'About half the price of the 4K one, and the lightest here at 20 lb.',
    buy: [['eBay, used from $415', eb('sony+vpl-hw45es&LH_BIN=1&_sop=15&_udlo=350&LH_ItemCondition=3000'), 1]], src: [['Specs', pc('sony-vpl-hw45es.htm')], ['Brightness test', pc('sony-vpl-hw453s-projector-review.htm')], ['Contrast test', 'https://www.soundandvision.com/content/sony-vpl-hw45es-3d-sxrd-projector-review-test-bench']] },
  { id: 'x35', k: 'bed', n: 'JVC DLA-X35', y: 2012, p: 400, d: [15.3, 30.5], l: 703, lt: 'Tested, movie mode, 1,000 at most. The test doesn’t say ANSI', col: 'Not checked', con: '32,000:1 and 31,500:1 in two tests. Maker says 50,000:1', note: 'Very deep blacks, and two tests back that up. But it’s old, the dimmest here and only 1080p. It weighs 33 lb.',
    buy: [['eBay, used $400', eb('jvc+dla-x35&LH_BIN=1&_sop=15&_udlo=350&LH_ItemCondition=3000'), 1]], src: [['Specs', pc('jvc-dla-x35b.htm')], ['Brightness test', 'https://www.projectorreviews.com/jvc/jvc-dla-x35-performance/'], ['Contrast test', 'https://www.avforums.com/reviews/jvc-x35-dila-projector-review.448/'], ['Second contrast test', 'https://www.projectorjunkies.com/jvc-x35-full-review/']] },
  { id: 'gt1080', k: 'short', n: 'Optoma GT1080HDR', y: 2019, best: 'My pick, if it must sit close', p: 749, d: [5.4], l: 3400, claim: 1, lt: 'ANSI, from reviews, test not confirmed. Maker says 3,800', col: 'Rec.709 84%, tested in one review. P3 not found', con: '50,000:1, maker’s number, boosted', note: 'Optoma has stopped making it, but B&H still sells it new. Used ones go for $470 to $599, but on December 27 the only one on eBay was $579 and marked “issues”.',
    buy: [['B&H $749', bh('1506441-REG/optoma_technology_gt1080hdr_busting_gaming_projector.html'), 1], ['ProjectorScreen $799', 'https://www.projectorscreen.com/products/optoma-gt1080hdr-hd-1080p-short-throw-home-entertainment-projector-with-3800-lumens', 1], ['Amazon $799', az('B07W62S2SJ')], ['eBay, watch for a used one', eb('optoma+gt1080hdr')], ['Facebook', fb('optoma%20gt1080hdr')]],
    src: [['Specs', pc('optoma-gt1080hdr.htm')], ['Review', 'https://hometechnologyreview.com/optoma-gt1080hdr-gaming-projector-review/'], ['Against the GT2000HDR', 'https://gagadget.com/en/423934-optoma-gt1080hdr-vs-gt2000hdr/']] },
  { id: 'gt2000', k: 'short', n: 'Optoma GT2000HDR', y: 2023, p: 809, d: [5.4], l: 3500, claim: 1, lt: 'ANSI, maker’s number', col: 'Not found', con: '300,000:1, maker’s number', note: 'Laser, so there’s no bulb to replace. Worth it only at $1,000 or less. The $809 seller has just 2 ratings.',
    buy: [['Amazon $920 to $1,050', az('B0C5BBCXRK')], ['eBay, used $809, new $950', eb('optoma+gt2000hdr&LH_BIN=1&_sop=15&_udlo=400'), 1], ['B&H $1,050', bh('1766094-REG/optoma_technology_gt2000hdr_3500_lumen_full_hd.html'), 1]], src: [['Specs', pc('optoma-gt2000hdr.htm')], ['Price history', 'https://trackpin.co/p/B0C5BBCXRK']] },
  { id: 'gt1090', k: 'short', n: 'Optoma GT1090HDR', y: 2020, p: 900, d: [5.4], l: 2110, lt: 'ANSI, tested, movie mode. 3,662 at most', col: 'Not found. Colors are only 38% as bright as white', con: '1,800:1, maker’s number', note: 'Laser, so there’s no bulb to replace. The Craigslist one comes with no remote or cables. The eBay one is also an auction: $700 with no bids on December 27, ending January 2.',
    buy: [['Craigslist, Brooklyn $900', cl('brooklyn-optoma-gt1090hdr-projector-no/gmHwYeRwQCCQrEN2mUVg82'), 1], ['eBay, used $1,100', eb('optoma+gt1090hdr&LH_BIN=1&_sop=15'), 1], ['Facebook', fb('optoma%20gt1090hdr')]], src: [['Specs', pc('optoma-gt1090hdr.htm')], ['Lab test', pc('Optoma-GT1090HDR-Short-Throw-Projector-Review.htm')]] },
  { id: 'th671', k: 'short', n: 'BenQ TH671ST', y: 2017, p: 582, d: [7.5, 9], l: 959, lt: 'ANSI, tested, movie mode. 2,638 at most', col: 'Rec.709 92%, maker’s number. P3 not found', con: '922:1 set up for video, tested. Maker says 10,000:1', note: 'The ones under $500 on eBay are broken and sold for parts.', buy: [['eBay, used from $582', eb('benq+th671st&LH_BIN=1&_sop=15&_udlo=300&LH_ItemCondition=3000'), 1], ['B&H, new $849', bh('1368370-REG/benq_th671st_1080p_3000lm_projector.html'), 1]], src: [['Specs', pc('benq-th671st.htm')], ['Brightness test', pc('BenQ-TH671ST-Review.htm')], ['Contrast test', 'https://hometheaterhifi.com/reviews/video-display/projectors/benq-th671st-dlp-projector-review/']] },
  { id: 'ht2150', k: 'short', n: 'BenQ HT2150ST', y: 2016, p: 405, d: [7.5, 9], l: 1240, lt: 'Tested, brightest mode. The test doesn’t say ANSI. Another got 1,600', col: 'Rec.709 96%, maker’s number. P3 not found', con: '15,000:1, maker’s number', note: 'One with 193 hours on it was $515.', buy: [['eBay, used $405 to $515', eb('benq+ht2150st&LH_BIN=1&_sop=15&_udlo=200'), 1]], src: [['Specs', pc('benq-ht2150st.htm')], ['Brightness test', 'https://www.techgearlab.com/reviews/small-and-home-office/projector/benq-ht2150st'], ['Second brightness test', 'https://h-m-entertainment.com/benq-ht2150st-review/']] },
  { id: 'vava', k: 'short', n: 'VAVA 4K', y: 2019, p: 650, d: [2.5], l: 1017, lt: 'Tested. The test doesn’t say ANSI', col: 'Rec.709 85 to 133%, P3 87 to 90%, tests disagree', con: '752 to 2,500:1', note: 'The Craigslist one comes with a screen, and the ad doesn’t say which model it is. Some sources say 2020 for the year.',
    buy: [['Craigslist, Astoria $800 with a screen', cl('astoria-brand-new-sealed-vava-4k-ultra/6bBn8AWTjjsJr8okvWguFv'), 1], ['eBay, used from $650', eb('vava+4k+projector&LH_BIN=1&_sop=15&_udlo=400&LH_ItemCondition=3000'), 1]], src: [['Brightness test', 'https://www.projectorreviews.com/vava/vava-4k-uhd-laser-tv-the-ust-projector-for-the-family-summary/'], ['Color test', 'https://www.soundandvision.com/content/vava-va-lt002-4k-laser-dlp-projector-review-test-bench'], ['Contrast test', 'https://www.avforums.com/reviews/vava-va-lt002-ust-4k-laser-projector-review.18586/']] },
  { id: 'e980', k: 'long', n: 'Epson Home Cinema 980', y: 2025, best: 'My pick for the backyard', p: 600, d: [13.2, 15.8], l: 4000, claim: 1, lt: 'Not ANSI. ISO, maker’s number', col: 'Not found', con: '16,000:1, maker’s number, boosted', note: 'The new price is a sale that ends December 27, then it’s $850. The refurbished one is sold by Epson itself, with a one-year warranty, free shipping and free returns.',
    buy: [['Best Buy $750', 'https://www.bestbuy.com/product/epson-home-cinema-980-3lcd-1080p-projector-white/JJG9Q2P22G/sku/6634708', 1], ['B&H $750', bh('1908983-REG/epson_v11hb63020_home_cinema_980_4000_lumen.html'), 1], ['Amazon $850', az('B0FHT7MZW2')], ['eBay, refurbished $600', 'https://www.ebay.com/itm/227265260566', 1]], src: [['Epson’s announcement', 'https://news.epson.com/news/hybrid-business-home-projectors']] },
  { id: 'hd30', k: 'long', n: 'Optoma HD30LV', y: 2023, p: 445, d: [16.3, 18.1], l: 4500, claim: 1, lt: 'ANSI, maker’s number', col: 'Not found', con: '22,000:1, maker’s number', note: 'ProjectorCentral, a review site, doubts it can really reach 4,500 lumens. I found no test of it.', buy: [['eBay, used $445', eb('optoma+hd30lv&LH_BIN=1&_sop=15'), 1], ['B&H $679', bh('1792358-REG/optoma_technology_hd30lv_450_lumen_full_hd.html'), 1]], src: [['Specs', pc('Optoma-HD30LV.htm')]] },
  { id: 'e2350', k: 'long', n: 'Epson Home Cinema 2350', y: 2022, p: 700, d: [14.4, 23.4], l: 2000, lt: 'ANSI, tested, average. 2,875 at most', col: 'Rec.709 about 92%, P3 about 73%', con: 'About 1,500:1, from a weak source', buy: [['eBay, used from $700', eb('epson+home+cinema+2350&LH_BIN=1&_sop=15&_udlo=300'), 1], ['B&H, new $1,300', bh('1727541-REG/epson_v11ha73020_home_cinema_2350_2800_lumen.html'), 1]], src: [['Brightness test', 'https://techgearlab.com/reviews/small-and-home-office/projector/epson-home-cinema-2350-4k-pro-uhd'], ['Second brightness test', pc('Epson-Home_Cinema_2350-reviews.htm')], ['Epson’s announcement', 'https://news.epson.com/news/home-cinema-2350-smart-gaming-projector'], ['Contrast', 'https://projectorvault.com/epson-home-cinema-2350-review']] },
  { id: 'e3800', k: 'long', n: 'Epson Home Cinema 3800', y: 2020, p: 871, d: [14.4, 23.4], l: 2269, lt: 'ANSI, tested, bright movie mode. 2,912 at most', col: 'Rec.709 about 100%, P3 70 to 78%, sources disagree', con: '1,700 to 2,050:1. One lab got 11,287:1', note: 'Be careful with the “new” one at $678: that seller has 1 rating, and others ask $1,250 or more.', buy: [['eBay, used from $871', eb('epson+home+cinema+3800&LH_BIN=1&_sop=15&_udlo=500&LH_ItemCondition=3000'), 1], ['eBay, new', eb('epson+home+cinema+3800&LH_BIN=1&_sop=15&LH_ItemCondition=1000')]], src: [['Lab test', pc('Epson-Home-Cinema-3800-Projector-Review.htm')], ['Second lab', 'https://www.soundandvision.com/content/epson-home-cinema-3800-4k-lcd-projector-review'], ['Year', 'https://www.gadgetreview.com/epson-home-cinema-3800-review']] },
  { id: 'ht2050', k: 'long', n: 'BenQ HT2050A', y: 2018, p: 449, d: [12.5, 16.3], l: 1530, lt: 'ANSI, tested, set up for video. 1,840 to 2,823 at most', col: 'Rec.709 96%, maker’s number, P3 not found', con: '1,310 to 2,090:1', buy: [['Craigslist, New York $449', cl('new-york-benq-ht2050a-1080p-home/794n6AbBKt7Kb22cvr34Dc'), 1], ['eBay, used', eb('benq+ht2050a&_sop=12')]], src: [['Specs', pc('benq-ht2050a.htm')], ['Brightness test', pc('BenQ-HT2050A-review.htm')], ['Second brightness test', pc('BenQ-HT2050A-vs-Epson-2150-vs-Optoma-GT1080Darbee.htm')], ['Color', 'https://www.gadgetreview.com/benq-ht2050a-review']] },
  { id: 'n1s', k: 'long', n: 'JMGO N1S 4K', y: 2025, p: 629, d: [13], l: 1100, claim: 1, lt: 'Not ANSI. ISO, maker’s number', col: 'P3 151%, maker’s number. Rec.709 not found', con: '1,767:1', note: 'A newer version is rated 1,700 lumens. It was $729 on December 9.', buy: [['Amazon search', 'https://www.amazon.com/s?k=JMGO+N1S+4K'], ['Amazon, newer version $729', az('B0GTVL7V12')]], src: [['Specs', pc('jmgo-n1s_4k.htm')], ['Contrast', 'https://www.thesmarthomehookup.com/']] },
  { id: 'x500', k: 'bed', n: 'JVC DLA-X500R', y: 2013, best: 'Deep blacks, sharper than the X35', p: 700, d: [15.3, 30.5], l: 1049, lt: 'Tested, movie mode, 1,300 at most. The test doesn’t say ANSI', col: 'Reviews say close to correct for Rec.709. Can’t show P3', con: '17,724:1 and 40,000:1 in two tests. Maker says 60,000:1', note: 'Much deeper blacks than the Sony 4K ones, but it’s 1080p sharpened to look like 4K. The $700 one is pickup only, over 60 miles away, with 14-day returns. The $945 one ships, takes no returns, and shipping puts it over $1,000. It weighs 32 lb.',
    buy: [['eBay $700, pickup only', 'https://www.ebay.com/itm/167813541233', 1], ['eBay $945, 300 hours', 'https://www.ebay.com/itm/356587088238', 1]], src: [['Specs', pc('jvc-dla-x500r.htm')], ['Brightness test', pc('jvc-x500r-projector-review.htm')], ['Contrast test', 'https://hometheaterhifi.com/reviews/video-display/projectors/jvc-dla-x500r-d-ila-3d-projector-review/']] },
  { id: 'x70', k: 'bed', n: 'JVC DLA-X70R', y: 2011, p: 900, d: [15.3, 30.5], l: 1200, claim: 1, lt: 'ANSI, maker’s number', col: 'Not checked', con: '80,000:1, maker’s number', note: 'From a store with 99.8% good ratings and 30-day returns. Older than the X500R, and I didn’t find a test of it. It weighs 33 lb.',
    buy: [['eBay $900', 'https://www.ebay.com/itm/198790374641', 1]], src: [['Specs', pc('jvc-dla-x70r.htm')]] },
  { id: 'vw295', k: 'bed', n: 'Sony VPL-VW295ES', y: 2018, best: 'Newest 4K Sony', p: 945, d: [14.8, 30.4], l: 1239, lt: 'Tested, movie mode, 1,430 at most. The test doesn’t say ANSI', col: 'P3 about 90% in one test, 90 to 95% in another', con: 'Not found. Sony gives no number', note: 'Shows more P3 color than the VW285ES. Shipping takes it to $1,011, but the seller accepts offers. That seller has 95.2% good ratings and takes no returns. It weighs 31 lb.',
    buy: [['eBay $945 or offer', 'https://www.ebay.com/itm/257907895236', 1]], src: [['Specs', pc('sony-vpl-vw295es.htm')], ['Brightness and color test', 'https://www.projectorreviews.com/sony/sony-vpl-vw295es-4k-home-theater-projector-review-performance/'], ['Second color test', 'https://www.avsforum.com/threads/sony-vpl-vw295es-4k-hdr-projector-review.3024636/']] },
  { id: 'hw55', k: 'bed', n: 'Sony VPL-HW55ES', y: 2013, p: 600, d: [15.2, 23], l: 964, lt: 'Tested, movie mode. The test doesn’t say ANSI. Another got 678', col: 'Reviews say very close to correct for Rec.709', con: '6,165:1, or 11,215:1 with the iris moving, tested. Another test got 3,845:1', note: 'Close to the HW45ES in tests, and that one costs less. No returns. It weighs 21 lb.',
    buy: [['eBay $600 or offer', 'https://www.ebay.com/itm/800452120927', 1]], src: [['Specs', pc('Sony-VPL-HW55ES-B.htm')], ['Brightness test', 'https://www.projectorreviews.com/sony/sony-vpl-hw55es-projector-performance/'], ['Second brightness test', 'https://hometheaterhifi.com/reviews/video-display/projectors/sony-vpl-hw55es-projector/'], ['Contrast test', 'https://www.avforums.com/reviews/sony-vpl-hw55es-hw55-3d-projector-review.10108/']] },
  { id: 'ht3550', k: 'bed', n: 'BenQ HT3550', y: 2019, best: 'Most color, tested', p: 613, d: [12.3, 16], l: 785, lt: 'ANSI, tested, movie mode. 1,575 at most', col: 'Rec.709 97.9% and P3 105%, tested', con: '30,000:1, maker’s number, boosted', note: 'Covers all of P3. I found no test of its contrast. It has to sit closer, 6 to 8 ft for 75″. The $613 one has a dead pixel, 433 hours and 60-day returns. The $650 one ships from Japan with 30-day returns. It weighs 9 lb.',
    buy: [['eBay $613, one dead pixel', 'https://www.ebay.com/itm/840221969856', 1], ['eBay $650, from Japan', 'https://www.ebay.com/itm/880240082108', 1]], src: [['Specs', pc('benq-ht3550.htm')], ['Lab test', pc('BenQ-HT3550-review.htm')]] },
  { id: 'l610', k: 'long', n: 'Epson PowerLite L610U', y: 2018, best: 'Brightest by far, for 180″ and up', p: 650, d: [14.7, 24], l: 6000, lt: 'ANSI, tested, brightest mode. A bit over 6,000', col: 'Not found. One owner says reds look off', con: '2,500,000:1, maker’s number, boosted', note: 'A laser office projector, so there’s no bulb to replace. The only one here that can handle 200″ with string lights on, but it needs to sit 20 ft back for that. At 16 ft the biggest picture is about 163″. Color is made for offices, not movies. This one has 3,605 of 20,000 hours on it, with 14-day returns. It weighs 19 lb. A $400 one on eBay is untested.',
    buy: [['eBay $650, free shipping', 'https://www.ebay.com/itm/840183295768', 1], ['eBay $750, 2,968 hours', 'https://www.ebay.com/itm/198788555612', 1]], src: [['Specs', pc('epson-powerlite_l610u.htm')], ['Brightness test', pc('epson-l601u-review.htm')]] },
  { id: 'g7400', k: 'long', n: 'Epson Pro G7400U', y: 2016, p: 750, d: [15.7, 25.3], l: 5500, claim: 1, lt: 'ANSI, maker’s number', col: 'Not found', con: '50,000:1, maker’s number, boosted', note: 'A big event projector with a brand new bulb, plus $28 shipping. That seller takes no returns. Another at $750 has 30-day returns but a scuffed lens. It weighs 28 lb.',
    buy: [['eBay $750, new bulb', 'https://www.ebay.com/itm/800838486322', 1], ['eBay $750, scuffed lens', 'https://www.ebay.com/itm/407370314942', 1]], src: [['Specs', pc('epson-pro_g7400u.htm')]] },
  { id: 'uhd38', k: 'long', n: 'Optoma UHD38x', y: 2022, best: '4K, nearly new', p: 799, d: [16.3, 18.1], l: 1747, lt: 'Tested, movie mode. The test doesn’t say ANSI. 3,792 at most, but green', col: 'Rec.709 only, no percentage found', con: '1,400:1, tested. Maker says 1,000,000:1', note: 'The used one has 292 hours, free shipping and free 30-day returns. B&H was out of stock.',
    buy: [['eBay $799, 292 hours', 'https://www.ebay.com/itm/801019741807', 1], ['B&H $999', bh('1734308-REG/optoma_technology_optoma_uhd38x_bright_4k.html'), 1]], src: [['Specs', pc('optoma-uhd38x.htm')], ['Lab test', 'https://www.laurentwillen.com/en/test-reviews/projectors-tests-reviews/optoma-uhd38x-4k-projector-test-review/']] },
  { id: 'px701', k: 'long', n: 'ViewSonic PX701-4K', y: 2021, p: 700, d: [16.3, 18], l: 1661, lt: 'ANSI, tested, movie mode. 2,582 at most', col: 'Rec.709 82.8% and P3 56.1%, tested', con: '12,000:1, maker’s number, boosted', note: 'The used one ships free with 30-day returns.',
    buy: [['eBay $700', 'https://www.ebay.com/itm/227671968434', 1], ['B&H $961', bh('1609861-REG/viewsonic_px701_4k_3_200_lumens_4k_home.html'), 1]], src: [['Specs', pc('viewsonic-px701-4k.htm')], ['Lab test', pc('ViewSonic-PX701-4K-Projector-Review.htm')]] },
  { id: 'tk700', k: 'long', n: 'BenQ TK700', y: 2022, p: 650, d: [12.3, 15.9], l: 3200, claim: 1, lt: 'ANSI, maker’s number', col: 'Not found', con: '10,000:1, maker’s number, boosted', note: 'Fits your 13 to 16 ft well. Both used ones have 30-day returns.',
    buy: [['eBay $650', 'https://www.ebay.com/itm/920256829275', 1], ['eBay $700, 1,523 hours', 'https://www.ebay.com/itm/377762375755', 1]], src: [['Specs', pc('benq-tk700.htm')]] },
  { id: 'px700', k: 'long', n: 'ViewSonic PX700HDH', y: 2024, p: 600, d: [16.2, 17.9], l: 3700, claim: 1, lt: 'ANSI, maker’s number', col: 'Not found', con: '22,000:1, maker’s number, boosted', note: 'Brand new for the same price as the refurbished Epson 980.',
    buy: [['B&H $600', bh('1890703-REG/viewsonic_px700hdh_3700_lumen_full_hd.html'), 1]], src: [['Specs', pc('viewsonic-px700hdh.htm')]] },
  { id: 'th575', k: 'long', n: 'BenQ TH575i', y: 2026, p: 431, d: [16.2, 17.9], l: 3800, claim: 1, lt: 'ANSI, maker’s number', col: 'Not found', con: '15,000:1, maker’s number, boosted', note: 'Came out in July 2026. B&H was out of stock.',
    buy: [['B&H $599', bh('1991613-REG/benq_9h_jrf77_1ja_th575i_3800_lumen_full_hd.html'), 1]], src: [['Specs', pc('benq-th575i.htm')]] },
  { id: 'tk700sti', k: 'short', n: 'BenQ TK700STi', y: 2021, best: 'Sharpest short throw', p: 875, d: [9.8, 11.8], l: 2584, lt: 'ANSI, tested, brightest mode', col: 'Rec.709 97.3%, P3 72 to 75%, tested', con: '1,011:1, tested. Maker says 10,000:1', note: '4K, but it needs about 10 ft, more than the other short throws. Neither seller takes returns.',
    buy: [['eBay $875', 'https://www.ebay.com/itm/117565026784', 1], ['eBay $895', 'https://www.ebay.com/itm/960351096142', 1]], src: [['Specs', pc('benq-tk700sti.htm')], ['Brightness test', pc('BenQ-TK700STi-Review.htm')], ['Contrast test', 'https://hometheaterhifi.com/reviews/video-display/projectors/benq-tk700sti-gaming-projector-review/']] },
  { id: 'gt2100', k: 'short', n: 'Optoma GT2100HDR', y: 2023, p: 475, d: [5.4], l: 3012, lt: 'ANSI, tested, brightest mode, which looks green. Maker says 4,200', col: 'Rec.709 about 90%, P3 74%, tested', con: '2,370:1, tested. Maker says 300,000:1', note: 'Laser, and the best tested short throw here. But the only one I found is sold as “for parts”: the seller says it works perfectly except for a small scuff on the lens, and takes no returns. Ask for a photo of the picture it makes first.',
    buy: [['eBay $475, scuffed lens', 'https://www.ebay.com/itm/960312076839', 1]], src: [['Specs', pc('optoma-gt2100hdr.htm')], ['Lab test', 'https://tech.yahoo.com/general/articles/optoma-gt2100hdr-review-184635463.html']] },
];
/* The columns. nw and us: new and used prices, [price, store, which buy link above (or the eBay item number as text), a word more, returnable Y or N (left out = the store's own rule in RET)], or text when there is none. r7 and p3: how much of each color range it shows. con: contrast. res: resolution. The second text says where the number is from, and a 1 after it = a reviewer tested it (checked box). BOOST: makers measure this with the light dimming between scenes, so it can't be set against a tested number. */
const RET = { 'B&H': 'Y', 'Best Buy': 'Y', ProjectorScreen: 'Y', Amazon: 'Y', Craigslist: 'N' };
const BOOST = 'Maker, boosted', SHIFT = 'Sharpened to look like 4K', NONE = ['Not listed', ''], CLOSE = ['No % found', 'Tests say close to correct'];
const SPEC = {
  vw285: { nw: 'Not sold new', us: [[849, 'eBay', 0, '306 hours', 'N'], [850, 'eBay', 1, '1,400 hours', 'N']], r7: CLOSE, p3: ['80% or more', 'Tested', 1], con: ['5,025:1', 'Tested. Another test: 14,000:1', 1], res: ['4K', 'True 4K'] },
  vw350: { nw: 'Not sold new', us: [[776, 'eBay', 0, 'free returns', 'Y']], r7: CLOSE, p3: ['No % found', 'Not made for P3'], con: ['6,217:1', 'Tested', 1], res: ['4K', 'True 4K'] },
  e5040: { nw: 'Not sold new', us: [[795, 'eBay', '128101663478', '+ $67 shipping', 'N'], [850, 'eBay', 0, 'free returns', 'Y']], r7: ['No % found', 'Maker says all of it'], p3: ['No % found', 'A review says close to all'], con: ['6,700:1', 'Tested, from a forum', 1], res: ['1080p', SHIFT] },
  hw45: { nw: 'Not sold new', us: [[415, 'eBay', '960331742544', '+ $35 shipping', 'Y']], r7: CLOSE, p3: NONE, con: ['5,650:1', 'Tested', 1], res: ['1080p', ''] },
  x35: { nw: 'Not sold new', us: [[400, 'eBay', '187908294485', '+ $150 shipping', 'Y']], r7: NONE, p3: NONE, con: ['32,000:1', 'Tested', 1], res: ['1080p', ''] },
  gt1080: { nw: [[749, 'B&H', 0], [799, 'ProjectorScreen', 1], [799, 'Amazon', 2]], us: [[579, 'eBay', '940195245032', 'has issues', 'Y']], r7: ['84%', 'Tested', 1], p3: NONE, con: ['50,000:1', BOOST], res: ['1080p', ''] },
  gt2000: { nw: [[920, 'Amazon', 0], [950, 'eBay', '880034895638', '', 'N'], [1050, 'B&H', 2]], us: [[809, 'eBay', '227562998115', '', 'N']], r7: NONE, p3: NONE, con: ['300,000:1', BOOST], res: ['1080p', ''] },
  gt1090: { nw: 'Not sold new', us: [[900, 'Craigslist', 0], [1100, 'eBay', '147744448613', '', 'N']], r7: NONE, p3: NONE, con: ['1,800:1', 'Maker'], res: ['1080p', ''] },
  th671: { nw: [[849, 'B&H', 1]], us: [[582, 'eBay', '134994431606', '+ $73 shipping', 'Y']], r7: ['92%', 'Maker'], p3: NONE, con: ['922:1', 'Tested', 1], res: ['1080p', ''] },
  ht2150: { nw: 'Not sold new', us: [[405, 'eBay', '366862024122', '', 'Y'], [515, 'eBay', '128252243069', '193 hours', 'Y']], r7: ['96%', 'Maker'], p3: NONE, con: ['15,000:1', BOOST], res: ['1080p', ''] },
  vava: { nw: [[800, 'Craigslist', 0, 'with a screen']], us: [[650, 'eBay', '237199684519', '+ $110 shipping', 'N']], r7: ['85 to 133%', 'Tests disagree', 1], p3: ['87 to 90%', 'Tested', 1], con: ['752 to 2,500:1', 'Tests disagree', 1], res: ['4K', 'By shifting pixels'] },
  e980: { nw: [[750, 'Best Buy', 0], [750, 'B&H', 1], [850, 'Amazon', 2]], us: [[600, 'eBay', 3, 'refurbished by Epson', 'Y']], r7: NONE, p3: NONE, con: ['16,000:1', BOOST], res: ['1080p', ''] },
  hd30: { nw: [[679, 'B&H', 1]], us: [[445, 'eBay', '137901431199', '', 'Y']], r7: NONE, p3: NONE, con: ['22,000:1', 'Maker'], res: ['1080p', ''] },
  e2350: { nw: [[1300, 'B&H', 1]], us: [[700, 'eBay', '198092046792', '+ $225 shipping', 'N']], r7: ['About 92%', 'Test not confirmed'], p3: ['About 73%', 'Test not confirmed'], con: ['About 1,500:1', 'Test not confirmed'], res: ['1080p', SHIFT] },
  e3800: { nw: [[1250, 'eBay', 1, 'or more']], us: [[871, 'eBay', '880203928589', '+ $66 shipping', 'N']], r7: ['About 100%', 'Test not confirmed'], p3: ['70 to 78%', 'Test not confirmed'], con: ['1,700 to 2,050:1', 'Tested. One lab: 11,287:1', 1], res: ['1080p', SHIFT] },
  ht2050: { nw: [[449, 'Craigslist', 0, 'unused']], us: 'None found', r7: ['96%', 'Maker'], p3: NONE, con: ['1,310 to 2,090:1', 'Tested', 1], res: ['1080p', ''] },
  n1s: { nw: [[629, 'Amazon', 0]], us: [[966, 'eBay', '801044113183', '+ $199 shipping', 'Y']], r7: NONE, p3: ['151%', 'Maker'], con: ['1,767:1', 'Test not confirmed'], res: ['4K', 'Maker'] },
  x500: { nw: 'Not sold new', us: [[700, 'eBay', 0, 'pickup only', 'Y'], [945, 'eBay', 1, '+ $171 shipping', 'N']], r7: CLOSE, p3: ['No % found', 'Not made for P3'], con: ['17,724:1', 'Tested. Another test: 40,000:1', 1], res: ['1080p', SHIFT] },
  x70: { nw: 'Not sold new', us: [[900, 'eBay', 0, '+ $44 shipping', 'Y']], r7: NONE, p3: NONE, con: ['80,000:1', 'Maker'], res: ['1080p', ''] },
  vw295: { nw: 'Not sold new', us: [[945, 'eBay', 0, '+ $66 shipping', 'N']], r7: NONE, p3: ['About 90%', 'Tested', 1], con: NONE, res: ['4K', 'True 4K'] },
  hw55: { nw: 'Not sold new', us: [[600, 'eBay', 0, '+ $66 shipping', 'N']], r7: CLOSE, p3: NONE, con: ['6,165:1', 'Tested', 1], res: ['1080p', ''] },
  ht3550: { nw: 'Not sold new', us: [[613, 'eBay', 0, '+ $129 shipping', 'Y'], [650, 'eBay', 1, '+ $124 shipping', 'Y']], r7: ['98%', 'Tested', 1], p3: ['105%', 'Tested', 1], con: ['30,000:1', BOOST], res: ['4K', 'By shifting pixels'] },
  l610: { nw: 'Not sold new', us: [[650, 'eBay', 0, 'free shipping', 'Y'], [750, 'eBay', 1, 'free shipping', 'N']], r7: NONE, p3: NONE, con: ['2,500,000:1', BOOST], res: ['1200p', 'Slightly over 1080p'] },
  g7400: { nw: 'Not sold new', us: [[750, 'eBay', 0, 'new bulb', 'N'], [750, 'eBay', 1, 'scuffed lens', 'Y']], r7: NONE, p3: NONE, con: ['50,000:1', BOOST], res: ['1200p', SHIFT] },
  uhd38: { nw: [[999, 'B&H', 1, 'out of stock']], us: [[799, 'eBay', 0, 'free returns', 'Y']], r7: NONE, p3: NONE, con: ['1,400:1', 'Tested', 1], res: ['4K', 'Maker'] },
  px701: { nw: [[961, 'B&H', 1]], us: [[700, 'eBay', 0, 'free shipping', 'Y']], r7: ['83%', 'Tested', 1], p3: ['56%', 'Tested', 1], con: ['12,000:1', BOOST], res: ['4K', 'Maker'] },
  tk700: { nw: 'Not sold new', us: [[650, 'eBay', 0, '+ $40 shipping', 'Y'], [700, 'eBay', 1, 'free shipping', 'Y']], r7: NONE, p3: NONE, con: ['10,000:1', BOOST], res: ['4K', 'Maker'] },
  px700: { nw: [[600, 'B&H', 0]], us: 'None found', r7: NONE, p3: NONE, con: ['22,000:1', BOOST], res: ['1080p', ''] },
  th575: { nw: [[599, 'B&H', 0, 'out of stock']], us: [[431, 'eBay', '168884690119', 'refurbished', 'Y']], r7: NONE, p3: NONE, con: ['15,000:1', BOOST], res: ['1080p', ''] },
  tk700sti: { nw: 'Not sold new', us: [[875, 'eBay', 0, '+ $18 shipping', 'N'], [895, 'eBay', 1, '+ $29 shipping', 'N']], r7: ['97%', 'Tested', 1], p3: ['72 to 75%', 'Tested', 1], con: ['1,011:1', 'Tested', 1], res: ['4K', 'Maker'] },
  gt2100: { nw: [[1545, 'eBay', '358474268149', '', '?']], us: [[475, 'eBay', 0, 'scuffed lens', 'N']], r7: ['About 90%', 'Tested', 1], p3: ['74%', 'Tested', 1], con: ['2,370:1', 'Tested', 1], res: ['1080p', ''] },
};
const STARRED = ['vw285', 'e980', 'gt1080'];
/* Over the limit with no price to show it by: last listed above $1,000. */
const OVER = ['m-jvcdlanz8', 'm-awolvisionltv3500pro', 'm-xgimihorizonsmax'], over = (p) => p.p > MAX || OVER.includes(p.id);
const KINDS = { bed: 'Bedroom INT', long: 'Long throw EXT', short: 'Short throw EXT' };
const FOR = { bed: 'Picture quality first, for a dark room.', long: 'For the backyard, with room to put the projector farther back.', short: 'For the backyard, when the projector has to sit close to the screen.' };
const GONE = [['Doesn’t fit', 'Formovie Theater. It sits right under the screen, its smallest picture is 80″, and it needs a perfectly flat screen, so it’s wrong for the bedroom and the backyard.']];
/* Screens and mounts. k: the lists it is in. t: screen or mount. by: price and link for each size it is sold in, so the row follows the backyard screen size. Prices were seen on CHECKED. */
const PLUS = { 100: [299, '1398904-REG/elite_screens_oms100h2plus_yard_master_plus_100_16_9.html', 'takes 4 to 6 weeks'], 120: [430, '1398905-REG/elite_screens_oms120h2plus_yard_master_plus_120_16_9.html', 'special order'], 135: [551, '1398906-REG/elite_screens_oms135h2plus_yard_master_plus_135_16_9.html', 'ships in 3 to 7 days'], 145: [599, '1398907-REG/elite_screens_oms145h2plus_yard_master_plus_145_16_9.html', 'special order'], 180: [1175, '1446052-REG/elite_screens_oms180h2plus_yard_master_plus_180_16_9.html', 'in stock'], 200: [1528, '1446054-REG/elite_screens_oms200h2plus_yard_master_plus_200_16_9.html', 'ships in 3 to 7 days'] };
const GEAR = [
  { id: 'g-72', k: ['bed'], t: 'screen', n: '72″ motorized screen, with remote', best: 'My pick, closest to 75″', p: 70, pt: 'New, free shipping', ret: 'Y', note: 'Rolls down from the wall or ceiling. I found no motorized one at exactly 75″. It’s a budget screen, so check it hangs flat: returns are free for 30 days.', buy: [['eBay $70', 'https://www.ebay.com/itm/398318453791', 1]] },
  { id: 'g-84', k: ['bed'], t: 'screen', n: 'Elite Screens Spectrum 84″, motorized', best: 'Better known brand', p: 250, pt: 'New, plus $80 shipping', ret: 'N', note: 'The next size up from a known screen maker. The Sony needs to be at least 8.3 ft back to fill it. Measure the wall first: the picture is 6.1 ft wide and the case is wider.', buy: [['eBay $250', 'https://www.ebay.com/itm/257880080391', 1]] },
  { id: 'g-plus', k: ['long', 'short'], t: 'screen', n: 'Elite Screens Yard Master Plus', best: 'My pick', by: PLUS, ret: 'Y', note: 'Free-standing folding frame that pulls the screen tight, which a short throw projector needs. The maker says to use it only in a light breeze, up to 7 mph, so take it down after.', buy: [] },
  { id: 'g-lite', k: ['long', 'short'], t: 'screen', n: 'Elite Screens Yard Master Lite 125″', best: 'Cheapest from a known brand', p: 89, pt: 'New, one size only', ret: 'Y', note: 'The maker lists it for both normal and short throw projectors. Returns are 30 days, and Elite charges a fee if it’s been opened.', buy: [['Elite Screens $89', 'https://shop.elitescreens.com/products/elite-screen-yard-master-lite', 1]] },
  { id: 'g-gator', k: ['long'], t: 'mount', n: 'Gator heavy-duty tray on a tripod', best: 'My pick', p: 110, pt: 'New, in stock', ret: 'Y', note: 'Steel tray, 19 by 16 inches, 36 to 48 inches high. Holds 45 lb, and the Epson 980 weighs 7. Not weatherproof, and neither is the projector: carry both in after the movie.', buy: [['B&H $110', bh('1317845-REG/gator_cases_gfw_utl_mediatray2_media_performance_trays_gator.html'), 1]] },
  { id: 'g-box', k: ['long'], t: 'mount', n: 'DeerTV weatherproof projector box', best: 'To leave it outside', p: 499, pt: 'New, bracket not included', ret: 'Y', note: 'Locking, fan-cooled box that keeps rain and dust out. The Epson 980 and Optoma GT1080HDR both fit. It weighs 20 lb and needs an outdoor 100 × 100 mm bracket plus outdoor power. Returns are 30 days, unused, minus a 15% fee.', buy: [['DeerTV $499', 'https://www.deertv.com/products/small-outdoor-projector-enclosure', 1]] },
  { id: 'g-vankyo', k: ['short'], t: 'mount', n: 'Vankyo PT20 low tripod', best: 'My pick, goes low', p: 40, pt: 'New, in stock', low: 1, ret: 'Y', note: 'Goes down to 17 inches, with straps to hold the projector. Holds 22 lb, and the GT1080HDR weighs 8. Not weatherproof: carry it in after.', buy: [['B&H $40', bh('1791563-REG/vankyo_tripods_tripod_projector_stand.html'), 1]] },
];
/* Column titles, which sort on a click. up: the first click puts the smallest first. */
const COLS = [['name', 'Name', 1], ['year', 'Year'], ['throw', 'Throw', 1], ['feet', 'Distance', 1], ['new', 'New price', 1], ['used', 'Used price', 1], ['ret', 'Returnable'], ['bright', 'Brightness, ANSI'], ['light', 'Light'], ['r7', 'Rec.709'], ['p3', 'P3'], ['con', 'Contrast'], ['res', 'Resolution'], ['align', 'Alignment'], ['lag', 'Input lag', 1], ['f24', 'True 24p']];
/* Table widths by column, so a dragged column keeps its own. [least px, share]. Name stays first. */
const WIDTHS = { name: [108, 1.4], year: [40, 0.35], throw: [58, 0.55], feet: [92, 1], new: [94, 1], used: [82, 1], ret: [80, 0.55], bright: [92, 1.05], light: [56, 0.6], r7: [62, 0.65], p3: [56, 0.7], con: [74, 0.9], res: [78, 0.75], align: [96, 1.1], lag: [60, 0.6], f24: [68, 0.65] };
export const columnOrder = (saved) => { const all = COLS.map((c) => c[0]).filter((k) => k !== 'name'), kept = Array.isArray(saved) ? [...new Set(saved)].filter((k) => all.includes(k)) : []; all.forEach((k, i) => { if (!kept.includes(k)) kept.splice(i ? kept.indexOf(all[i - 1]) + 1 : 0, 0, k); }); return kept; };
/* Only the wide table moves; the narrow card layout keeps its own places. */
const orderCss = (order) => { const P = '#view-projector', tpl = ['44px', ...['name', ...order].map((k) => `minmax(${WIDTHS[k][0]}px, ${WIDTHS[k][1]}fr)`), '36px'].join(' ');
  return `@media (min-width: 1441px) { ${P} .wifi-row.proj-row, ${P} .proj-cols { grid-template-columns: ${tpl}; } ${order.map((k, i) => `${P} .proj-row > [data-c="${k === 'bright' ? 'lum' : k}"], ${P} .proj-cols > [data-col="${k}"] { order: ${i + 1}; }`).join(' ')} ${P} .proj-row > .collapse, ${P} .proj-cols > span:last-child { order: 90; } ${P} .proj-row > .wifi-more { order: 91; } }`; };
/* Columns whose numbers are either tested or not. Ticking one keeps only rows tested in it (pref.f['t_' + key]). */
const CHECKABLE = ['bright', 'r7', 'p3', 'con', 'lag', 'f24'], lagOf = (p) => p.lg || LAG[p.like || p.id] || [0, 0, '?', 0, 0, ''];
const isTested = (key, p, s) => (key === 'bright' ? !p.claim && !!p.l : key === 'lag' ? !!lagOf(p)[1] : key === 'f24' ? !!lagOf(p)[3] : !!s[key]?.[2]);
/* How the picture is lined up: lens shift, zoom, focus, keystone. Fields as in projector-align.js. */
export const alignOf = (p) => ({ ...ALIGN[p.like || p.id], ...p.al });
const ALIGNS = [['shift', (a) => a.shift === 'motor' || a.shift === 'manual'], ['mshift', (a) => a.shift === 'motor'], ['zoom', (a) => a.zoom === 'motor' || a.zoom === 'manual'], ['focus', (a) => a.focus === 'auto'], ['key', (a) => a.key === 'auto']];
const alignScore = (a) => (a.shift || a.zoom || a.focus || a.key ? ({ motor: 40, manual: 20 }[a.shift] || 0) + ({ motor: 8, manual: 6, digital: 1 }[a.zoom] || 0) + ({ auto: 4, motor: 3, manual: 1 }[a.focus] || 0) + ({ auto: 2, manual: 1 }[a.key] || 0) : null);
export function alignWords(a) {
  const shift = { motor: 'Motor lens shift', manual: 'Manual lens shift', none: 'No lens shift' }[a.shift] || '', range = [a.v && `${a.v} up/down`, a.h && `${a.h} sideways`].filter(Boolean).join(', ');
  const zoom = { motor: 'Motor zoom', manual: 'Manual zoom', digital: 'Digital zoom only', none: 'No zoom' }[a.zoom], focus = { auto: 'Auto focus', motor: 'Motor focus', manual: 'Manual focus', fixed: 'Fixed focus' }[a.focus], key = { auto: 'Auto keystone', manual: 'Manual keystone', none: 'No keystone' }[a.key];
  return [shift, [range, zoom && zoom + (a.zx > 1 && (a.zoom === 'motor' || a.zoom === 'manual') ? ` ${a.zx}×` : ''), focus, key && key + (a.keyd ? ` (${a.keyd})` : ''), a.extra].filter(Boolean)];
}
const canBed = (p) => p.k === 'bed' || !!p.bed || BED_TOO.includes(p.id);
/* Short or long throw, from how far back it sits for a 150″ picture (10.9 ft is one screen width). */
export const throwOf = (p) => { if (p.nk && !p.d) return 'Not listed'; const r = p.d ? p.d[0] / 10.89 : 0; return p.k === 'short' || (r && r <= 0.95) ? 'Short' : r || p.k === 'long' ? 'Long' : 'Not listed'; };
export const specOf = (p, base) => {
  const c = COLOR[p.like || p.id]; if (!c) return base; const s = { ...base }, has = (v) => /\d\s*%/.test(v[0]);
  for (const [key, i] of [['r7', 0], ['p3', 3]]) if (!has(s[key]) && c[i]) s[key] = [c[i] + '%', c[i + 1] ? 'Tested' : 'Maker', c[i + 1], c[i + 2]];
  if (!has(s.r7) && c[7] && c[8]) s.r7 = ['See review', c[7].replace(/^Review: */, ''), 0, c[8]];
  return s;
};
const SORTS = [['star', 'Starred first'], ['price', 'Lowest price', 1], ['near', 'Closest to the screen', 1], ...COLS], upFirst = (k) => !!SORTS.find((s) => s[0] === k)[2];
/* What makes the light. Rows added later carry it as `bulb`. */
const LIGHTS = ['Lamp', 'LED', 'Laser + LED', 'Laser', 'RGB laser'];
const BULB = Object.fromEntries(Object.entries({
  Lamp: 'm-optomauhd35stx vw285 vw350 e5040 hw45 x35 x500 x70 vw295 hw55 ht3550 gt1080 th671 ht2150 e980 hd30 e2350 e3800 ht2050 g7400 uhd38 px701 px700 th575 tk700 tk700sti m-jvcdlax700r m-sonyvplvw365es m-sonyvplvw675es m-sonyvplhw50es m-sonyvplhw40es m-sonyvplhw30es m-mitsubishihc9000d m-epsonhomecinema5050ube m-epsonhomecinema5030ub m-epsonhomecinema4010 m-panasonicptae8000u m-benqht4050 m-optomauhd60',
  LED: 'm-xgimielfinflip4k m-benqgp520 m-benqx3000i m-nexigopj40gen3 m-nexigopj40pro m-elephasw1k m-tclc1 m-vopllsg3pro m-onoayoono5pro m-happrunj7pro m-elephasyg561 m-fudonigc888a m-aurzend1rcube m-aurzend1r m-goiaeygo2 m-vopllsk3 m-magcubichy350gt m-lyncastx7 m-goodeeyg600m m-happrunh1 m-zoaybugc357 m-groviewjq818c m-wanbomozart1pro m-samsungthefreestyle m-tclplaycube m-epsonlifestudioflexplus m-ankernebulap1 m-yaberk3 m-aurzeneazzed1max',
  'Laser + LED': 'm-ankernebulacosmos4kse m-nexigotrivisionultra m-xgimihorizonsmax m-xgimihorizonspro',
  Laser: 'm-jvcdlanz8 gt2000 gt1090 gt2100 l610 vava m-epsonls800 m-epsonpowerlitel210sf m-epsonqb1000 m-optomauhz50 m-epsonhomecinemals100 m-epsonls500 m-epsonprol1100u m-panasonicptrz570w m-epsonhomecinemals11000 m-samsungthepremierelsp7t m-dells718ql m-lghu85la m-lghu80ka m-dangbeidbox02pro m-dangbeimarspro m-dangbeiatom',
  'RGB laser': 'n1s m-jmgon11080p m-hisensel9q m-valerionvisionmastermax m-valerionvisionmasterpro2 m-valerionstreammasterplus m-xgimihorizon20 m-xgimihorizon20pro m-xgimihorizon20max m-hisensem2pro m-awolvisionltv3500pro m-hisensec1 m-lgcinebeamqhu710pb m-lgcinebeamspu615u m-nexigoaurorapropj92 m-xgimimogo4laser',
}).flatMap(([type, ids]) => ids.split(' ').map((id) => [id, type])));
const SAME_LIGHT = { 'Triple laser': 'RGB laser', 'LED + laser': 'Laser + LED' }; // the page reader's and review search's names
const lightOf = (p) => { const b = SAME_LIGHT[p.bulb] || p.bulb; return LIGHTS.includes(b) ? b : BULB[p.id] || 'Not listed'; };
/* Short throws whose color is good enough to also show in the bedroom list. */
const BED_TOO = ['tk700sti', 'ht2150', 'gt2100'];
const returnsOf = (s) => { const all = [s.nw, s.us].flatMap((v) => (Array.isArray(v) ? v.map((x) => x[4] || RET[x[1]] || '?') : [])); return all.length ? all : ['?']; };
/* One filter for each column: [key, title, choices as [value, words]]. No choices = type to search. */
const least = (list, unit = '') => [['', 'Any'], ...list.map((v) => [String(v), `${v.toLocaleString('en-US')}${unit} or more`])];
const FILTERS = [
  ['name', 'Name'],
  ['year', 'Year', [['', 'Any'], ...[2025, 2023, 2020, 2017].map((y) => [String(y), `${y} or newer`])]],
  ['throw', 'Throw', [['', 'Any'], ['Short', 'Short'], ['Long', 'Long']]],
  ['use', 'For', [['', 'Any'], ['bed', 'Bedroom'], ['ext', 'Backyard']]],
  ['price', 'Price, up to $'],
  ['ret', 'Returnable', [['', 'Any'], ['Y', 'Yes'], ['N', 'No'], ['?', 'Not sure']]],
  ['bright', 'Brightness', least([1000, 2000, 3000, 5000], ' lumens')],
  ['light', 'Light', [['', 'Any'], ['nolamp', 'No lamp to replace'], ['anylaser', 'Any laser'], ...LIGHTS.map((t) => [t, t])]],
  ['r7', 'Rec.709', least([80, 90, 95], '%')], ['p3', 'P3', least([70, 80, 90], '%')],
  ['con', 'Contrast', least([1000, 3000, 5000, 15000], ':1')],
  ['lag', 'Input lag', [['', 'Any'], ['20', '20 ms or less'], ['40', '40 ms or less'], ['60', '60 ms or less']]],
  ['f24', 'True 24p', [['', 'Any'], ['Y', 'Yes'], ['N', 'No'], ['?', 'Not sure']]],
  ['align', 'Alignment', [['', 'Any'], ['shift', 'Lens shift'], ['mshift', 'Motor lens shift'], ['zoom', 'Optical zoom'], ['focus', 'Auto focus'], ['key', 'Auto keystone']]],
  ['res', 'Resolution', [['', 'Any'], ['4k', '4K'], ['true', 'True 4K'], ['hd', '1080p or 1200p'], ['low', 'Below 1080p']]],
];

const digits = (t) => { const m = String(t).replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? +m[0] : null; };
const cheapest = (v) => (Array.isArray(v) && v.some((x) => x[0]) ? Math.min(...v.map((x) => x[0]).filter(Boolean)) : null);
/* What a row is sorted by. null (nothing known) always goes last, whichever way round. */
export function sortValue(key, p, s) {
  if (key === 'name') return p.n.toLowerCase();
  if (key === 'new' || key === 'used') return cheapest(key === 'new' ? s.nw : s.us);
  if (key === 'price') return p.p || null;
  if (key === 'year') return p.y || null;
  if (key === 'throw') return { Short: 1, Long: 2 }[throwOf(p)] || null;
  if (key === 'near' || key === 'feet') return p.d ? p.d[0] : null;
  if (key === 'bright') return p.l || null;
  if (key === 'align') return alignScore(alignOf(p));
  if (key === 'lag') return lagOf(p)[0] || null;
  if (key === 'f24') return { Y: 2, N: 1 }[lagOf(p)[2]] || null;
  if (key === 'light') return LIGHTS.indexOf(lightOf(p)) + 1 || null;
  if (key === 'ret') { const all = [s.nw, s.us].flatMap((v) => (Array.isArray(v) ? v.map((x) => x[4] || RET[x[1]] || '?') : [])).filter((r) => r !== '?'); return all.length ? all.filter((r) => r === 'Y').length / all.length : null; }
  if (key === 'res') { const t = s.res[0], n = /8k/i.test(t) ? 4320 : /4k/i.test(t) ? 2160 : digits(t); return n && n + (s.res[1] === 'True 4K' ? 1 : 0); }
  return digits(s[key][0]);
}
const TYPES = { projector: 'Projector', screen: 'Screen', mount: 'Mount or stand' };
const SIZES = [100, 120, 135, 150, 180, 200], INT = [65, 72, 75, 84, 100], LEVELS = ['Too dim', 'A bit dim', 'Enough', 'Plenty'];
/* Whether a projector gets past the filters. f: { column key: chosen value, tested: true = a reviewer's numbers only }. */
export function matches(p, s, f) {
  const light = lightOf(p);
  if (f.tested && p.claim) return false;
  if (CHECKABLE.some((key) => f['t_' + key] && !isTested(key, p, s))) return false;
  return FILTERS.every(([key]) => {
    const v = f[key];
    if (!v) return true;
    if (key === 'name') return p.n.toLowerCase().includes(v.trim().toLowerCase());
    if (key === 'year') return p.y >= +v;
    if (key === 'throw') return throwOf(p) === v;
    if (key === 'use') return v === 'bed' ? canBed(p) : p.k !== 'bed';
    if (key === 'price') { const c = [cheapest(s.nw), cheapest(s.us)].filter((x) => x !== null); return c.length > 0 && Math.min(...c) <= +v; }
    if (key === 'ret') return returnsOf(s).includes(v);
    if (key === 'bright') return p.l >= +v;
    if (key === 'lag') { const ms = lagOf(p)[0]; return !!ms && ms <= +v; }
    if (key === 'align') return !!ALIGNS.find((x) => x[0] === v)?.[1](alignOf(p));
    if (key === 'f24') { const t = lagOf(p)[2]; return v === (t === 'Accepts' ? '?' : t); }
    if (key === 'light') return v === 'nolamp' ? !['Lamp', 'Not listed'].includes(light) : v === 'anylaser' ? /laser/i.test(light) : light === v;
    if (key === 'res') { const t = s.res[0]; return v === 'true' ? s.res[1] === 'True 4K' : v === '4k' ? /4k|8k/i.test(t) : v === 'hd' ? /1080p|1200p/.test(t) : !/4k|8k|1080p|1200p|not listed/i.test(t); }
    const n = digits(s[key][0]);
    return n !== null && n >= +v && (!f.tested || !!s[key][2]);
  });
}

/* Lumens a plain white screen this big needs after dark, least and comfortable. String lights take 1.65 to 2 times as much (an estimate). From projectorscreen.com's outdoor guide: 2,000 at 150″, and it goes by the screen's area. */
export function need(size, lights) { const dark = 2000 * (size / 150) ** 2; return lights ? [dark * 1.65, dark * 2] : [dark, dark * 1.65]; }
export function level(lumens, size, lights) { const [least, good] = need(size, lights); return lumens >= good ? 3 : lumens >= least ? 2 : lumens >= least * 0.8 ? 1 : 0; }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EASE = 'cubic-bezier(.2,.8,.2,1)', count = (v) => Math.round(v).toLocaleString('en-US'), money = (v) => '$' + count(v);
const read = (v) => { try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const link = (u) => (/^https:\/\//i.test(u || '') ? u : ''), num = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
const feet = (d, size) => { const f = d.map((x) => { const v = x * size / 150; return v < 10 ? Math.round(v * 10) / 10 : Math.round(v); }); return f.length > 1 && f[0] !== f[1] ? `${f[0]} to ${f[1]} ft` : `${f[0]} ft`; };
const TICK = '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const CHEVRON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';

/* Blanks found on a later search (projector-fill.js). Only what is missing is filled. */
export function fillIn(p) {
  const f = FILL[p.id]; if (!f) return p;
  const s = { ...(p.spec || SPEC[p.id]) }, o = { ...p, spec: s }, label = (tested) => (tested ? 'Tested' : 'Maker');
  if (!o.y && f.y) o.y = f.y; if (!o.d && f.d) o.d = [f.d]; if (lightOf(o) === 'Not listed' && f.bulb) o.bulb = f.bulb;
  if (!o.l && f.l) Object.assign(o, { l: f.l, claim: f.lTested ? 0 : 1, lt: f.lTested ? 'ANSI, tested' : 'ANSI, maker’s number' });
  for (const key of ['r7', 'p3']) if (f[key] && !/\d\s*%/.test(s[key][0])) s[key] = [f[key] + '%', label(f[key + 'Tested']), f[key + 'Tested'], f[key + 'Url']];
  if (f.con && !/\d:1/.test(s.con[0])) s.con = [f.con, label(f.conTested), f.conTested];
  if (f.res && /not listed/i.test(s.res[0])) s.res = [f.res, ''];
  const lg = LAG[p.id] || [0, 0, '?', 0, 0, ''];
  if ((!lg[0] && f.lag) || (!/^[YN]$/.test(lg[2]) && f.f24)) o.lg = [lg[0] || f.lag || 0, lg[0] ? lg[1] : f.lagTested || 0, /^[YN]$/.test(lg[2]) ? lg[2] : f.f24 || lg[2], /^[YN]$/.test(lg[2]) ? lg[3] : f.f24Tested || 0, /^[YN]$/.test(lg[2]) ? lg[4] : 0, (lg[0] ? lg[5] : f.lagUrl) || lg[5], /^[YN]$/.test(lg[2]) ? '' : f.f24Url || ''];
  return o;
}

/* The screen sizes being compared, smallest first. Saved before there could be several: one number. */
function picked(all, many, one, fallback) { const list = all.filter((s) => (Array.isArray(many) ? many.includes(s) : one === s)); return list.length ? list : [fallback]; }

export function mount(root, api) {
  const old = api.store.get('projector', {}), pref = { sizes: picked(SIZES, old.sizes, old.size, 150), ints: picked(INT, old.ints, old.int, 75), lights: old.lights !== false, sort: SORTS.some((s) => s[0] === old.sort) ? old.sort : 'star', flip: old.flip === true, order: columnOrder(old.order), f: old.f && typeof old.f === 'object' ? { ...old.f } : {} };
  for (const [k, , opts] of FILTERS) if (opts && !opts.some(([v]) => v === pref.f[k])) delete pref.f[k];
  const section = (id, title, html, closed = false) => { const shut = closed ? api.shut(id) !== false : !!api.shut(id); return `<section><div class="section-head"><button class="collapse" type="button" data-collapse="${id}" aria-label="Collapse or expand ${title}" aria-expanded="${!shut}">${CHEVRON}</button><h2>${title} <span class="badge"></span></h2></div><div class="collapsible" data-collapsible="${id}" data-open="${!shut}"><div class="inner">${html}</div></div></section>`; };
  const sizes = (id, label, list, key) => `<div class="wifi-ctl wifi-spot"><span id="${id}">${label}</span><div class="seg multi" data-sizes="${key}" style="--n:${list.length}" role="group" aria-labelledby="${id}">${list.map((s) => `<button type="button" data-${key}="${s}">${s}″</button>`).join('')}</div></div>`;
  const fld = (label, k, more = 'inputmode="decimal" maxlength="7"') => `<label class="fld"><span>${label}</span><input name="${k}" autocomplete="off" ${more}></label>`;
  const pickOne = (label, k, opts) => `<label class="fld"><span>${label}</span><select class="fsel" name="${k}"><option value="">Not sure</option>${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
  const cols = `<div class="wifi-cols proj-cols"><span></span>${COLS.map(([key, c]) => `<div class="proj-col" data-col="${key}"><button type="button" class="proj-sortby" data-by="${key}" title="${key === 'name' ? 'Click to sort' : 'Click to sort, drag to move'}"><span>${c}</span>${CHEVRON}</button>${CHECKABLE.includes(key) ? `<button type="button" class="proj-tk" role="checkbox" aria-checked="false" data-tk="${key}" title="Only tested ${c} numbers" aria-label="Only tested ${c} numbers"><span class="proj-ck" data-on="false" aria-hidden="true">${TICK}</span></button>` : ''}</div>`).join('')}<span></span></div>`;
  const addForm = `<dialog class="edlg" aria-labelledby="proj-dt"><form novalidate><div class="edit-head"><h2 id="proj-dt">Add a projector</h2></div><div class="edit-body">${fld('Link', 'u', 'type="url" maxlength="600" placeholder="Paste a link"')}
      <button type="button" class="chip-btn proj-hand" data-manual aria-expanded="false">Add specs by hand ${CHEVRON}</button>
      <div class="proj-only proj-manual" data-shut="true" inert><div class="inner"><label class="fld"><span>What is it?</span><select class="fsel" name="t"><option value="projector">Projector</option><option value="screen">Screen</option><option value="mount">Mount or stand</option></select></label>${fld('Name', 'n', `maxlength="60" placeholder="Name and model"`)}
        <label class="fld"><span>For</span><select class="fsel" name="k"><option value="">Not sure</option>${Object.entries(KINDS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label><div class="duo">${fld('Price $', 'p')}<label class="fld"><span>New or used</span><select class="fsel" name="c"><option value="new">New</option><option value="used">Used</option></select></label></div><label class="fld"><span>Returnable</span><select class="fsel" name="r"><option value="?">Not sure</option><option value="Y">Yes</option><option value="N">No</option></select></label><div class="proj-only proj-specs"><div class="inner"><div class="duo">${fld('Year', 'y', 'inputmode="numeric" maxlength="4"')}${fld('Lumens, ANSI', 'l')}</div><div class="duo">${fld('Rec.709 %', 'r7')}${fld('P3 %', 'p3')}</div><div class="duo">${fld('Contrast', 'con', 'maxlength="20" placeholder="5,000:1"')}${fld('Resolution', 'res', 'maxlength="20" placeholder="1080p"')}</div>${fld('Feet back for a 150″ screen', 'd')}<label class="fld"><span>Light</span><select class="fsel" name="bulb"><option value="">Not sure</option>${LIGHTS.map((t) => `<option>${t}</option>`).join('')}</select></label><div class="duo">${pickOne('Lens shift', 'ls', [['manual', 'Manual'], ['motor', 'Motor'], ['none', 'None']])}${pickOne('Zoom', 'zm', [['manual', 'Manual'], ['motor', 'Motor'], ['digital', 'Digital only'], ['none', 'None']])}</div><div class="duo">${pickOne('Focus', 'fz', [['auto', 'Auto'], ['motor', 'Motor'], ['manual', 'Manual'], ['fixed', 'Fixed']])}${pickOne('Keystone', 'ks', [['auto', 'Auto'], ['manual', 'Manual'], ['none', 'None']])}</div></div></div></div></div><p class="err" role="status"></p></div>
      <div class="edit-foot"><span class="grow"></span><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Add</button></div></form></dialog>`;
  root.innerHTML = `<div class="wifi proj">
    <div class="wifi-head"><p class="wifi-sum" role="status"></p><button type="button" class="btn primary" data-add>+ Add projector</button></div>
    <div class="wifi-tools">
      <div class="wifi-ctl"><span id="proj-l-sort">Sort by</span><div class="proj-sort"><select class="fsel" data-sort aria-labelledby="proj-l-sort">${SORTS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select><button type="button" class="chip-btn" data-flip aria-label="Reverse the order">${CHEVRON}</button></div></div>
      ${sizes('proj-l-int', 'INT screen sizes, pick any', INT, 'int')}${sizes('proj-l-size', 'EXT screen sizes, pick any', SIZES, 'size')}
      <div class="wifi-ctl"><span id="proj-l-sw">EXT at night</span><div class="chips" role="group" aria-labelledby="proj-l-sw"><button type="button" class="chip-btn" data-lights>String lights on</button></div></div>
      <div class="wifi-ctl"><span id="proj-l-star">Show</span><div class="chips" role="group" aria-labelledby="proj-l-star"><button type="button" class="chip-btn" data-starred>Starred only</button></div></div>
      <p class="proj-need" role="status"></p><p class="proj-key"><span><span class="proj-ck" data-on="true" aria-hidden="true">${TICK}</span>Tested by a reviewer</span><span><span class="proj-ck" data-on="false" aria-hidden="true">${TICK}</span>Maker’s own number, or a test I couldn’t confirm</span></p></div>
    ${section('proj-filter', 'Filters', `<div class="proj-filters">${FILTERS.map(([k, t, opts]) => k === 'price' ? `<div class="wifi-ctl"><span>${t}</span><div class="proj-step"><button type="button" class="chip-btn" data-step="-50" aria-label="$50 less">−</button><input class="fsel" type="number" inputmode="numeric" min="0" step="50" data-f="price" placeholder="Any" aria-label="Highest price in dollars" autocomplete="off"><button type="button" class="chip-btn" data-step="50" aria-label="$50 more">+</button></div></div>` : `<label class="wifi-ctl"><span>${t}</span>${opts ? `<select class="fsel" data-f="${k}">${opts.map(([v, w]) => `<option value="${v}">${w}</option>`).join('')}</select>` : `<input class="fsel" type="search" data-f="${k}" placeholder="Search" autocomplete="off" maxlength="40">`}</label>`).join('')}<div class="proj-filter-end"><button type="button" class="chip-btn" data-tested>Tested numbers only</button><button type="button" class="chip-btn" data-clear>Clear filters</button></div></div>`, true)}
    ${section('proj-all', 'Projectors', `<p class="proj-for">Bedroom ones are worked out for each INT screen size you picked, in a dark room, and backyard ones for each EXT size.</p>${cols}<div class="wifi-rows" data-list="all"></div><p class="proj-for proj-none" data-none="all" hidden>Nothing matches these filters.</p>`)}
    ${section('scr-gear', 'Screens', '<div class="proj-add-row"><button type="button" class="btn primary" data-add="screen">+ Add screen</button></div><ul class="proj-why"><li><b>Flatness</b> is most of it. A tensioned or framed screen stays flat; a cheap hanging sheet ripples, which shows when the picture pans.</li><li><b>Fabric.</b> Cheap ones are plain white cloth. Pricier light-rejecting fabric only helps when there is light to fight.</li><li><b>Claims.</b> “4K”, “8K” and high “gain” on a cheap screen mean little.</li><li><b>For you:</b> after dark outside and in a dark bedroom, a cheap to mid matte white screen is enough. Spend on keeping it flat.</li></ul><div class="wifi-rows" data-gear="screen"></div>')}
    ${section('proj-gear', 'Mounts and stands', '<div class="wifi-rows" data-gear="mount"></div>')}
    ${section('proj-gone', 'Ruled out', `<h3 class="proj-gh">Over $1,000</h3>${cols}<div class="wifi-rows" data-list="gone"></div><h3 class="proj-gh">Other reasons</h3><div class="wifi-rows">${GONE.map(([n, t]) => `<article class="wifi-row wifi-no"><h3>${n}</h3><p>${t}</p></article>`).join('')}</div>`)}
    <p class="wifi-note">From research on ${CHECKED}. Prices on buy links marked “checked” were seen in the store that day. The others, Amazon included, came from search results. Used ones sell fast, so look before you buy. Prices filled in for projectors that had none are mostly eBay listings seen on December 27, so read the ad before buying. A projector with no price anywhere was taken off. Lamps wear out and cost money to replace; laser and LED light doesn’t need swapping. Most eBay, Amazon search and Facebook links open a search, not one item. Distances are worked out from each maker’s specs: use the maker’s own calculator before mounting anything. The bars go by a plain white screen with string lights kept off it, and what string lights add is an estimate. Brightness is in ANSI lumens wherever I found an ANSI number, and in movie mode where a lab tested it. Rows that say “Not ANSI” only have the maker’s ISO number, which isn’t the same thing, so don’t compare them directly. Rec.709 is the color range of normal HD video, and P3 is the wider one movies and HDR use. “Not listed” means I found nothing. “No % found” means a review or the maker talked about it, but nobody gave a percentage. A contrast marked “boosted” is measured with the light dimming between scenes, so it always looks far higher than a tested one. A maker’s number often reads higher than a test. Returnable: Y means the seller or store takes returns, N means no, and ? means I couldn’t find out. You may have to pay return shipping or a fee. For Amazon it’s their usual rule, so check the seller. Input lag is the delay between a controller and the picture: under 20 ms is good for games, and it doesn’t matter for films. Figures were measured at different settings, so treat small differences as a tie. True 24p means films play at their own 24 frames a second without added stutter. I found no pixel response times. Alignment: lens shift moves the picture by moving the lens and costs no sharpness; keystone squares it up by reshaping the image, which costs some. Rows added from review videos use the reviewer’s measurements where there are any. Many of their prices are older, or are the price said in the video, so check the store. A brighter screen (1.3 gain) adds about 30%. At 200″ with string lights, only the Epson L610U is bright enough, and its color is made for offices.</p></div>
    ${addForm}`;
  const $ = (s, r = root) => r.querySelector(s), dlg = $('dialog'), rows = new Map(), gears = new Map();

  const KNOWN = [...LIST, ...MORE].map(fillIn);
  /* What the Mac found in reviews for an added projector. Blanks are filled; a tested figure also beats the page's own claim. */
  let research = {}, asked = 0;
  async function reviews() {
    if (Date.now() - asked < 60000) return; asked = Date.now();
    try { const r = await fetch('/api/proj-research'); if (!r.ok) return; const next = await r.json(); if (JSON.stringify(next) !== JSON.stringify(research)) { research = next; draw(); } } catch { /* offline: ask again later */ }
  }
  function withReviews(own, o, f) {
    const s = { ...own.spec }, p = { ...own, v: own.v + f.at, spec: s }, label = (tested) => (tested ? 'Tested' : 'Maker');
    if (f.l && (!o.l || (o.lk && f.lTested))) Object.assign(p, { l: f.l, claim: f.lTested ? 0 : 1, lt: f.lTested ? 'ANSI, tested' : 'ANSI, maker’s number' });
    if (!p.y && f.y) p.y = f.y; if (!p.d && f.d) p.d = [f.d]; if (!p.bulb && f.bulb) p.bulb = f.bulb;
    for (const key of ['r7', 'p3']) if (f[key] && (!o[key] || f[key + 'Tested'])) s[key] = [f[key] + '%', label(f[key + 'Tested']), f[key + 'Tested'], link(f[key + 'Url'])];
    if (f.con && (!o.con || f.conTested)) s.con = [f.con, label(f.conTested), f.conTested];
    if (f.res && !o.res) s.res = [f.res, ''];
    if (f.al) p.al = { ...f.al, ...own.al };
    if (f.lag || f.f24) p.lg = [f.lag || 0, f.lagTested, f.f24 || '?', f.f24Tested, 0, link(f.lagUrl || f.f24Url)];
    p.src = (f.src || []).filter(([, u]) => link(u)); p.note = f.note || own.note;
    p.got = p.src.length || f.l || f.lag || f.r7 || f.con ? 'reviews' : own.got;
    return p;
  }
  const added = ([id, v]) => {
    const o = read(v); if (!o) return null; const r = o.r === 'Y' || o.r === 'N' ? o.r : '?', t = o.t === 'screen' || o.t === 'mount' ? o.t : '', price = num(o.p), used = o.c === 'used';
    const base = !t && o.like ? KNOWN.find((x) => x.id === o.like) : null, b = base?.spec || (base && SPEC[base.id]), mine = price ? [[price, 'Your link', base ? base.buy.length : 0, '', r]] : null, url = link(o.u);
    const pct = (x) => (num(x) ? [num(x) + '%', ''] : NONE), LT = { ansi: 'ANSI, maker’s number', iso: 'Not ANSI: maker’s ISO number', plain: 'Not stated if ANSI' };
    const al = { ...(o.ls && { shift: o.ls }), ...(o.zm && { zoom: o.zm }), ...(o.fz && { focus: o.fz }), ...(o.ks && { key: o.ks }) };
    const own = { id, al, own: 1, v, w: o.w, got: o.got, like: base?.id, ret: r, t, k: KINDS[o.k] ? o.k : 'long', nk: !KINDS[o.k], n: String(o.n || 'Projector'), y: num(o.y), p: price, pt: used ? 'Used' : 'New', d: num(o.d) ? [num(o.d)] : null, l: num(o.l), bulb: o.bulb, claim: 1, lt: LT[o.lk] || 'Added by hand',
      spec: { nw: !used && mine ? mine : 'Not listed', us: used && mine ? mine : 'Not listed', r7: pct(o.r7), p3: pct(o.p3), con: o.con ? [String(o.con), ''] : NONE, res: o.res ? [String(o.res), ''] : NONE }, buy: url ? [['Your link', url]] : [], src: [] };
    if (!base) return t || !research[id] ? own : withReviews(own, o, research[id]);
    const spec = { ...b, ...(mine && { [used ? 'us' : 'nw']: mine }), ...(r !== '?' && { ret: r }) };
    // What was typed by hand wins over the list's figure.
    for (const k of ['r7', 'p3', 'con', 'res']) if (o[k]) spec[k] = own.spec[k];
    const typed = { ...(own.y && { y: own.y }), ...(own.d && { d: own.d }), ...(own.l && { l: own.l, claim: 1, lt: own.lt }), ...(o.bulb && { bulb: o.bulb }), al };
    return { ...base, id, own: 1, v, w: o.w, got: o.got, like: base.id, t: '', k: KINDS[o.k] ? o.k : base.k, n: own.n, p: price || base.p, best: '', note: base.note, buy: [...base.buy, ...own.buy] /* prices point at their links by place in this list: yours goes last */, src: base.src || [], spec, ...typed };
  };
  const every = () => [...KNOWN, ...Object.entries(api.get()).filter(([k]) => k.startsWith('p:')).map(added).filter(Boolean)];
  const all = () => every().filter((p) => !p.t), gear = (k) => [...GEAR.filter((g) => g.k.includes(k)), ...every().filter((g) => g.t && (g.k === k || (g.nk && k === 'long')))].sort((a, b) => (a.t === 'mount') - (b.t === 'mount'));
  const starred = (p) => { const v = api.get()['s:' + p.id]; return v == null ? STARRED.includes(p.id) : v === '1'; };
  const cell = (k, label, big = '', small = '') => `<p class="wifi-cell" data-c="${k}"><span>${label}</span><b>${big}</b><small>${small}</small></p>`;
  const out = (t, u, cls = '') => `<a ${cls} href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
  const at = (p, i) => (typeof i === 'string' ? 'https://www.ebay.com/itm/' + i : p.buy[i]?.[1]), yn = (r, t) => `<p class="proj-yn" data-r="${r}"><b>${r}</b><small>${esc(t)}</small></p>`;
  /* One line for New and one for Used, or one per listing when they differ. */
  const returns = (s) => [['New', s.nw], ['Used', s.us]].flatMap(([t, v]) => { if (typeof v === 'string') return []; const all = v.map(([m, store, , more, r]) => [r || RET[store] || '?', v.filter((x) => x[0] === m).length > 1 && more ? more.replace('+ ', '') : money(m)]); return !all.length ? [] : all.every(([r]) => r === all[0][0]) ? [yn(all[0][0], t)] : all.map(([r, m]) => yn(r, m)); }).join('') || yn('?', '');
  const lagCells = (p) => {
    const [ms, tested, f24, sure, only1080, src, src24 = ''] = lagOf(p), box = (on, t) => `<span class="proj-ck" data-on="${!!on}" aria-hidden="true">${TICK}</span>${t}`, a = (t, label, u = src) => (u ? out(t, u, `aria-label="${esc(`${p.n}, ${label}, open the source`)}"`) : t);
    const yes = f24 === 'Y' || f24 === 'N', word = yes ? f24 : '?', why = yes ? box(sure, (sure ? 'Tested' : 'Spec says') + (only1080 ? ', 1080p only' : '')) : f24 === 'Accepts' ? 'Takes 24p, not confirmed' : 'Not found';
    return cell('lag', 'Input lag', ms ? a(`${ms} ms`, 'input lag') : '<em>Not listed</em>', ms ? box(tested, tested ? 'Tested' : 'Not a test') : '') + `<p class="wifi-cell" data-c="f24" data-r="${word}"><span>True 24p</span><b>${yes ? a(word, 'true 24p', src24 || src) : word}</b><small>${why}</small></p>`;
  };
  const alignCell = (p) => {
    const a = alignOf(p), [head, lines] = alignWords(a), big = head || (lines.length ? 'Lens shift not listed' : 'Not listed'), t = head ? esc(big) : `<em>${big}</em>`;
    return cell('align', 'Alignment', link(a.src) ? out(t, a.src, `aria-label="${esc(`${p.n}, alignment, open the source`)}"`) : t, lines.map(esc).join('<br>'));
  };
  /* Feet back for each picked screen size. One number on file and an optical zoom = the far end is the zoom ratio times the near one. */
  const distLines = (d) => (d ? [...new Set([...pref.ints, ...pref.sizes])].sort((a, b) => a - b).map((n) => `${n}″: ${feet(d, n)}`).join('<br>') : '<em>Not listed</em>');
  const reach = (p) => { const a = alignOf(p), zooms = a.zoom === 'motor' || a.zoom === 'manual'; return p.d && (p.d.length === 1 && zooms && a.zx ? [p.d[0], p.d[0] * a.zx] : p.d); };
  const distCell = (p) => {
    const a = alignOf(p), d = reach(p), one = d && (d.length === 1 || d[0] === d[1]);
    return cell('feet', 'Distance', distLines(d), one && (a.zoom === 'none' || a.zoom === 'digital') ? 'No zoom, so one spot' : '');
  };
  function build(p, list) {
    const e = document.createElement('article'), d = 'proj-d-' + (list === 'bed' && p.k !== 'bed' ? 'bed-' : '') + p.id, open = api.shut(d) === false, s = specOf(p, p.spec || SPEC[p.id]); e.className = 'wifi-row proj-row'; e.dataset.id = p.id; e.classList.toggle('proj-open', open);
    const c = COLOR[p.like || p.id], facts = p.own && !p.like ? [] : [['Color', p.col], ['Color accuracy', c && [c[7], c[6] && `Delta E ${c[6]}`].filter(Boolean).join('. ')], ['Contrast', p.con]].filter(([, v]) => v), tick = (on, t) => `<span class="proj-ck" data-on="${!!on}" aria-hidden="true">${TICK}</span>${esc(t)}`, pair = (k, label, [a, b, on, src]) => { const none = a === NONE[0] || a === CLOSE[0], v = none ? `<em>${a}</em>` : esc(a); return cell(k, label, src ? out(v, src, `aria-label="${esc(`${p.n}, ${label}, open the source`)}"`) : v, b && k !== 'res' && a !== CLOSE[0] && a !== 'See review' ? tick(on, b) : esc(b)); };
    const prices = (k, label, v) => `<div class="wifi-cell" data-c="${k}"><span>${label}</span>${typeof v === 'string' ? `<b><em>${v}</em></b>` : v.map(([m, store, i, more]) => `<p class="proj-pr"${m > MAX ? ' data-over' : ''}>${link(at(p, i)) ? out(money(m), at(p, i), `aria-label="${esc(`${p.n}, ${money(m)} at ${store}, open the store page`)}"`) : money(m)}<small>${esc(store)}${more ? `, ${esc(more)}` : ''}</small></p>`).join('')}</div>`;
    e.innerHTML = `<button type="button" class="wifi-pick" data-star aria-label="Star ${esc(p.n)}"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/></svg></button>
      <div class="proj-name"><h3>${esc(p.n)}</h3>${p.best ? `<small><b>${esc(p.best)}</b></small>` : ''}<small class="dist"></small></div>
      ${cell('year', 'Year', p.y || '<em>Not listed</em>')}${cell('throw', 'Throw', throwOf(p) === 'Not listed' ? '<em>Not listed</em>' : throwOf(p), [canBed(p) && 'Bedroom', p.k !== 'bed' && 'Backyard'].filter(Boolean).join(' or '))}
      ${prices('new', 'New price', s.nw)}${prices('used', 'Used price', s.us)}<div class="wifi-cell" data-c="ret"><span>Returnable</span>${returns(s)}</div><p class="wifi-cell" data-c="lum"><span>Brightness, ANSI</span><b class="wifi-sig">${p.l ? count(p.l) : '<em class="none">Not listed</em>'}<i aria-hidden="true"><em></em><em></em><em></em></i></b><small class="fit"></small><small>${p.l ? tick(!p.claim, p.lt) : 'No ANSI number found'}</small></p>${cell('light', 'Light', lightOf(p) === 'Not listed' ? '<em>Not listed</em>' : lightOf(p))}${pair('r7', 'Rec.709', s.r7)}${pair('p3', 'P3', s.p3)}${pair('con', 'Contrast', s.con)}${pair('res', 'Resolution', s.res)}${lagCells(p)}${alignCell(p)}${distCell(p)}
      <button class="collapse" type="button" data-collapse="${esc(d)}" aria-label="Details of ${esc(p.n)}" aria-expanded="${open}">${CHEVRON}</button>
      <div class="collapsible wifi-more" data-collapsible="${esc(d)}" data-open="${open}"><div class="inner">${p.note ? `<p>${esc(p.note)}</p>` : ''}${facts.length ? `<dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
        <div class="wifi-links">${p.buy.map(([t, u, ok]) => out(esc(t) + (ok ? ' <small>checked</small>' : ''), u, 'class="btn"')).join('')}${p.own ? '<button type="button" class="btn danger" data-del>Delete</button>' : ''}</div>${p.src.length ? `<p class="proj-src">Numbers from: ${p.src.map(([t, u]) => out(esc(t), u)).join(', ')}</p>` : ''}</div></div>`;
    if (p.p > MAX) e.dataset.over = '';
    return e;
  }
  function buildGear(g) {
    const e = document.createElement('article'); e.className = 'wifi-row proj-gear'; e.dataset.id = g.id;
    e.innerHTML = `<div class="proj-name"><h3>${esc(g.n)}</h3><small>${[TYPES[g.t], g.nk ? '' : [].concat(g.k).includes('bed') ? 'Bedroom' : 'Backyard', g.best && `<b>${esc(g.best)}</b>`].filter(Boolean).join(' · ')}</small></div>${cell('price', 'New price', g.p ? money(g.p) : '<em>Not listed</em>', esc(g.pt))}<div class="wifi-cell" data-c="ret"><span>Returnable</span>${yn(g.ret || '?', '')}</div>
      <div class="proj-gn"><p></p><div class="wifi-links">${(g.by ? [['', '#', 1]] : g.buy).map(([t, u, ok]) => out(`<span>${esc(t)}</span>${ok ? ' <small>checked</small>' : ''}`, u, 'class="btn"')).join('')}${g.own ? '<button type="button" class="btn danger" data-del>Delete</button>' : ''}</div></div>`;
    return e;
  }
  function drawGear() {
    const seen = new Set();
    const every1 = [...new Map(Object.keys(KINDS).flatMap(gear).map((g) => [g.id, g])).values()].sort((a, b) => (fresh.get(b.id) || 0) - (fresh.get(a.id) || 0)), placed = { screen: 0, mount: 0 };
    every1.forEach((g) => {
      const box = $(`[data-gear="${g.t}"]`), i = placed[g.t]++, id = g.id; let e = gears.get(id); seen.add(id); if (e && e.dataset.v !== (g.v || '')) { e.remove(); e = null; } if (!e) { e = buildGear(g); e.dataset.v = g.v || ''; gears.set(id, e); }
      if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
      let text = g.note || '';
      if (g.by) { const s = Object.keys(g.by).map(Number).reduce((a, b) => (Math.abs(b - pref.sizes.at(-1)) < Math.abs(a - pref.sizes.at(-1)) ? b : a)), [p, u, when] = g.by[s], a = $('.wifi-links a', e); $('[data-c="price"] b', e).textContent = money(p); $('[data-c="price"] small', e).textContent = `${s}″ size, ${when}`; a.href = bh(u); $('span', a).textContent = `B&H ${money(p)}, ${s}″`; }
      if (g.low) text = `The GT1080HDR shoots its picture upward: at ${pref.sizes.at(-1)}″ the bottom edge lands about ${Math.round(pref.sizes.at(-1) * 0.49 * 0.16)} inches above the lens. So it has to sit low, about ${feet([5.4], pref.sizes.at(-1))} from the screen. ${text}`;
      $('.proj-gn p', e).textContent = text || (g.w ? 'Reading the page…' : g.got === 'no' ? 'That page wouldn’t share its details.' : '');
    });
    for (const [id, e] of gears) if (!seen.has(id)) { e.remove(); gears.delete(id); }
    $('[data-collapse="scr-gear"] + h2 .badge').textContent = placed.screen; $('[data-collapse="proj-gear"] + h2 .badge').textContent = placed.mount;
  }
  /* Rows stay in place and only their numbers change, so bars and order glide. */
  function draw(first = false) {
    const saved = api.store.get('projector', {}); pref.sizes = picked(SIZES, saved.sizes || pref.sizes, 0, 150); pref.ints = picked(INT, saved.ints || pref.ints, 0, 75);
    const list = all(), far = 1e9, { sizes: ext, lights, sort } = pref, size = ext[ext.length - 1], up = upFirst(sort) !== pref.flip;
    const val = (p) => sortValue(sort, p, specOf(p, p.spec || SPEC[p.id]));
    const by = sort === 'star' ? (a, b) => (starred(b) - starred(a)) * (pref.flip ? -1 : 1) : (a, b) => { const x = val(a), y = val(b); if (x === null || y === null) return (x === null) - (y === null); return (x < y ? -1 : x > y ? 1 : 0) * (up ? 1 : -1); };
    const was = new Map([...rows].map(([id, e]) => [id, e.getBoundingClientRect().top]));
    const f = pref.f, active = Object.values(f).filter(Boolean).length, shown = list.filter((p) => (!f.star || starred(p)) && matches(p, specOf(p, p.spec || SPEC[p.id]), f)), seen = new Set();
    for (const k of ['all', 'gone']) {
      const box = $(`[data-list="${k}"]`), mine = shown.filter((p) => (k === 'gone') === over(p)).sort((a, b) => (fresh.get(b.id) || 0) - (fresh.get(a.id) || 0) || by(a, b) || (a.p || far) - (b.p || far));
      mine.forEach((p, i) => {
        const key = k + '|' + p.id; let e = rows.get(key); if (e && e.dataset.v !== (p.v || '')) { e.remove(); e = null; } if (!e) { e = build(p, k); e.dataset.v = p.v || ''; rows.set(key, e); } seen.add(key);
        if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
        const on = starred(p), bed = p.k === 'bed' || (f.use === 'bed' && canBed(p)), wide = bed ? pref.ints.at(-1) : size, lit = lights && !bed, n = level(p.l, wide, lit), fit = (s) => { const at = level(p.l, s, lit); return lit && at < 2 && level(p.l, s, false) > 1 ? `Enough for ${s}″ with lights off` : `${LEVELS[at]} for ${s}″`; };
        $('[data-c="feet"] b', e).innerHTML = distLines(reach(p));
        e.classList.toggle('on', on); $('[data-star]', e).setAttribute('aria-pressed', on);
        $('.dist', e).textContent = [p.w ? 'Finding specs…' : p.got === 'like' ? 'Specs from the same model on the list' : p.got === 'page' ? 'Specs read from your link' : p.got === 'reviews' ? 'Figures from reviews' : p.got === 'no' ? 'That page wouldn’t share its specs' : ''].filter(Boolean).join(' · '); e.classList.toggle('finding', !!p.w); $('.wifi-sig', e).dataset.n = p.l ? n : 0;
        $('.fit', e).innerHTML = p.l ? (bed ? pref.ints : ext).map(fit).join('<br>') : '';
      });
      $(`[data-collapse="proj-${k}"] + h2 .badge`).textContent = mine.length + (k === 'gone' && !active ? GONE.length : 0);
      const none = $(`[data-none="${k}"]`); if (none) none.hidden = !!mine.length;
    }
    for (const [key, e] of rows) if (!seen.has(key)) { e.remove(); rows.delete(key); }
    $('[data-collapse="proj-filter"] + h2 .badge').textContent = active ? `${active} on` : '';
    for (const el of root.querySelectorAll('[data-f]')) { const v = f[el.dataset.f] || ''; if (el.value !== v && document.activeElement !== el) el.value = v; el.classList.toggle('on', !!v); }
    const only = $('[data-starred]'); only.classList.toggle('on', !!f.star); only.setAttribute('aria-pressed', !!f.star);
    for (const b of root.querySelectorAll('[data-tk]')) { const on = !!f['t_' + b.dataset.tk]; b.setAttribute('aria-checked', on); b.firstElementChild.dataset.on = on; }
    const tested = $('[data-tested]'); tested.classList.toggle('on', !!f.tested); tested.setAttribute('aria-pressed', !!f.tested); $('[data-clear]').disabled = !active;
    drawGear();
    if (!first) for (const [id, e] of rows) { const y = was.get(id), d = y === undefined ? 0 : y - e.getBoundingClientRect().top; if (y === undefined) e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); else if (Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 320, easing: EASE }); }
    const stars = list.filter(starred), ten = (v) => count(Math.round(v / 10) * 10);
    $('.wifi-sum').innerHTML = stars.length ? `<b>${stars.length} starred</b><span>${stars.map((p) => esc(p.n)).join(', ')}</span>` : '<b>Nothing starred</b><span>Tap a star to keep one on your list</span>';
    // One line per backyard size. Dim lamps indoors are counted like string lights outside (an estimate).
    $('.proj-need').textContent = [...ext.map((s) => { const [least, good] = need(s, lights); return `Outside, a ${s}″ screen ${lights ? 'with string lights on' : 'after dark, no lights,'} needs about ${ten(least)}${lights ? ` to ${ten(good)}` : ''} lumens.`; }), ...pref.ints.map((s) => `Inside, a ${s}″ screen with dim lights on needs about ${need(s, true).map(ten).join(' to ')} lumens.`)].join('\n');
    const sw = $('[data-lights]'); sw.classList.toggle('on', lights); sw.setAttribute('aria-pressed', lights); $('[data-sort]').value = sort; $('[data-flip]').classList.toggle('flipped', pref.flip); $('[data-flip]').setAttribute('aria-pressed', pref.flip);
    for (const b of root.querySelectorAll('[data-col]')) { const on = b.dataset.col === sort; b.classList.toggle('on', on); b.firstElementChild.setAttribute('aria-pressed', on); if (on) b.dataset.dir = up ? 'up' : 'down'; }
    segs();
  }
  function segs() {
    for (const [key, now] of [['int', pref.ints], ['size', pref.sizes]]) for (const b of root.querySelectorAll(`[data-sizes="${key}"] button`)) { const on = now.includes(+b.dataset[key]); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  }
  const style = document.createElement('style'); root.append(style); style.textContent = orderCss(pref.order);
  /* Moves one column, and every header and on-screen cell glides to its new place (the held header follows the pointer instead). */
  function place(key, to, held) {
    const order = pref.order.filter((k) => k !== key); order.splice(to, 0, key); if (order.join() === pref.order.join()) return;
    const seen = [...root.querySelectorAll('.proj-cols > [data-col], .proj-row > .wifi-cell')].filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
    const was = seen.map((el) => el.getBoundingClientRect().left);
    pref.order = order; style.textContent = orderCss(order);
    seen.forEach((el, i) => { if (el === held) return; el.getAnimations().forEach((a) => a.cancel()); const dx = was[i] - el.getBoundingClientRect().left; if (Math.abs(dx) > 1) el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 280, easing: EASE }); });
  }
  let drag = null, dragged = false;
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.proj-cols > [data-col]'); if (!b || b.dataset.col === 'name' || e.button || drag) return;
    dragged = false; drag = { b, key: b.dataset.col, x: e.clientX, grab: e.clientX - b.getBoundingClientRect().left, id: e.pointerId, moving: false };
  });
  root.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return; const { b, key } = drag;
    if (!drag.moving) { if (Math.abs(e.clientX - drag.x) < 6) return; drag.moving = true; b.setPointerCapture(drag.id); b.classList.add('held'); }
    const others = [...b.parentElement.querySelectorAll('[data-col]')].filter((x) => x !== b && x.dataset.col !== 'name').sort((x, y) => pref.order.indexOf(x.dataset.col) - pref.order.indexOf(y.dataset.col));
    b.style.transform = ''; const middle = e.clientX - drag.grab + b.offsetWidth / 2;
    place(key, others.filter((x) => { const r = x.getBoundingClientRect(); return r.left + r.width / 2 < middle; }).length, b);
    b.style.transform = `translateX(${e.clientX - drag.grab - b.getBoundingClientRect().left}px)`;
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return; const { b, moving } = drag; drag = null; if (!moving) return;
    dragged = true; const from = b.style.transform; b.style.transform = ''; b.classList.remove('held'); b.animate([{ transform: from }, { transform: 'none' }], { duration: 240, easing: EASE }); api.store.set('projector', pref);
  };
  root.addEventListener('pointerup', drop); root.addEventListener('pointercancel', drop);
  root.addEventListener('keydown', (e) => {
    const b = e.target.closest?.('.proj-cols > [data-col]'), step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!b || !e.altKey || !step || b.dataset.col === 'name') return;
    e.preventDefault(); place(b.dataset.col, Math.max(0, Math.min(pref.order.length - 1, pref.order.indexOf(b.dataset.col) + step))); api.store.set('projector', pref);
  });
  const set = (k, v, more) => { Object.assign(pref, { [k]: v }, more); api.store.set('projector', { ...api.store.get('projector', {}), [k]: v, ...more }); if (k === 'sort') fresh.clear(); draw(); };
  // Whole $50s; the first press from blank starts at the $1,000 limit.
  const stepPrice = (v, by) => { const n = !v ? 1000 : by > 0 ? Math.floor(v / 50) * 50 + 50 : Math.ceil(v / 50) * 50 - 50; return n > 0 ? String(n) : ''; };
  const close = () => { if (!dlg.open || dlg.classList.contains('closing')) return; dlg.classList.add('closing'); setTimeout(() => { dlg.classList.remove('closing'); dlg.close(); }, 200); };

  /* A phone card shows the main figures; its arrow shows the rest. The arrow itself is handled by the site, so this runs just after it. */
  function unfold(row, button) {
    setTimeout(() => {
      const open = button.getAttribute('aria-expanded') === 'true', more = $('.wifi-more', row), from = row.offsetHeight;
      row.getAnimations().forEach((a) => a.cancel());
      if (!matchMedia('(max-width: 640px)').matches) return row.classList.toggle('proj-open', open);
      let to;
      if (open) { row.classList.add('proj-open'); to = row.offsetHeight - more.offsetHeight + more.firstElementChild.scrollHeight; }
      else { row.classList.remove('proj-open'); to = row.offsetHeight - more.offsetHeight; row.classList.add('proj-open'); }
      row.style.overflow = 'hidden';
      const run = row.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 280, easing: EASE });
      run.onfinish = () => { row.classList.toggle('proj-open', open); row.style.overflow = ''; };
    });
  }

  root.addEventListener('click', (e) => {
    const arrow = e.target.closest('.proj-row > .collapse'); if (arrow) unfold(arrow.parentElement, arrow);
    if (dragged && e.target.closest('[data-col]')) { dragged = false; return; }
    if (e.target === dlg || e.target.closest('[data-close]')) return close();
    const hand = e.target.closest('[data-manual]'); if (hand) return manual(hand.getAttribute('aria-expanded') !== 'true');
    const b = e.target.closest('button'); if (!b || b.closest('dialog')) return; const d = b.dataset, id = b.closest('[data-id]')?.dataset.id;
    if (d.step) set('f', { ...pref.f, price: stepPrice(+pref.f.price, +d.step) });
    else if (d.by) set('sort', d.by, { flip: d.by === pref.sort && !pref.flip }); else if (d.tk) set('f', { ...pref.f, ['t_' + d.tk]: !pref.f['t_' + d.tk] }); else if ('starred' in d) set('f', { ...pref.f, star: !pref.f.star }); else if ('tested' in d) set('f', { ...pref.f, tested: !pref.f.tested }); else if ('clear' in d) set('f', {}); else if ('flip' in d) set('flip', !pref.flip); else if ('lights' in d) set('lights', !pref.lights); else if (d.size || d.int) { const k = d.size ? 'sizes' : 'ints', s = +(d.size || d.int), next = pref[k].includes(s) ? pref[k].filter((x) => x !== s) : [...pref[k], s].sort((x, y) => x - y); if (next.length) set(k, next); }
    else if ('add' in d) { $('form').reset(); manual(false); if (d.add) $('[name="t"]').value = d.add; kind(); $('.err').textContent = ''; dlg.showModal(); $('[name="u"]', dlg).focus(); }
    else if ('star' in d) { const p = all().find((x) => x.id === id); if (!p) return; api.save({ ['s:' + id]: starred(p) ? '0' : '1' }); draw(); $('svg', b).animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.2)' }, { transform: 'none' }], { duration: 300, easing: EASE }); }
    else if ('del' in d) { api.save({ [id]: null }); draw(); api.toast('Deleted', api.undo); }
  });
  root.addEventListener('change', (e) => { if (e.target.dataset.f && e.target.tagName === 'SELECT') set('f', { ...pref.f, [e.target.dataset.f]: e.target.value }); if ('sort' in e.target.dataset) set('sort', e.target.value, { flip: false }); if (e.target.name === 't') kind(); });
  root.addEventListener('input', (e) => { const k = e.target.dataset.f; if (k === 'name' || k === 'price') set('f', { ...pref.f, [k]: e.target.value }); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  const fresh = new Map(), busy = new Set();
  const kind = () => { const t = $('[name="t"]').value; $('.proj-specs').dataset.shut = t !== 'projector'; $('#proj-dt').textContent = { screen: 'Add a screen', mount: 'Add a mount or stand' }[t] || 'Add a projector'; };
  const manual = (open) => { const box = $('.proj-manual'); box.dataset.shut = !open; box.inert = !open; $('[data-manual]').setAttribute('aria-expanded', open); };
  /* Reads the page behind a row that is already on screen, then fills its blanks. */
  async function fill(id) {
    if (busy.has(id)) return; busy.add(id);
    const row = read(api.get()[id]); let res = null;
    try { const r = await fetch('/api/product', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: row?.u, specs: 1 }), signal: AbortSignal.timeout(25000) }); if (r.ok) res = await r.json(); } catch { /* blocked or offline: the list may still know the model */ }
    const now = read(api.get()[id]); busy.delete(id); if (!now?.w) return; // deleted meanwhile
    const next = filled(now, res, KNOWN);
    api.fill({ [id]: JSON.stringify(next) }); draw();
    if (next.p > MAX) api.toast('Over $1,000, so it’s under Ruled out');
  }
  const resume = () => { for (const [id, v] of Object.entries(api.get())) if (id.startsWith('p:') && read(v)?.w) fill(id); };
  $('form').addEventListener('submit', (e) => {
    e.preventDefault(); const f = new FormData(e.target), v = (k) => String(f.get(k) || '').trim(), n = (k) => num(v(k).replace(/[$,]/g, '')), err = (m, k) => { $('.err').textContent = m; if (k === 'n') manual(true); $(`[name="${k}"]`, dlg).focus(); };
    const url = v('u') && !/^[a-z]+:/i.test(v('u')) ? 'https://' + v('u') : v('u');
    if (url && !link(url)) return err('Use a link that starts with https://', 'u'); if (!url && !v('n')) return err('Paste a link, or add it by hand with a name.', 'n');
    const type = v('t') === 'projector' ? '' : v('t'), id = 'p:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const row = { n: v('n') || nameFromUrl(url) || (type === 'screen' ? 'New screen' : 'New projector'), u: url, k: v('k'), p: n('p'), c: v('c'), r: v('r'), ...(type ? { t: type } : { y: n('y'), l: n('l'), d: n('d'), r7: n('r7'), p3: n('p3'), con: v('con'), res: v('res'), bulb: v('bulb'), ls: v('ls'), zm: v('zm'), fz: v('fz'), ks: v('ks') }), ...(url && { w: 1, ...(!v('n') && { an: 1 }) }) };
    fresh.set(id, fresh.size + 1); api.save({ [id]: JSON.stringify(row) }); close(); draw(); api.toast('Added', api.undo);
    const card = root.querySelector(`[data-id="${id}"]`);
    if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE }); } else if (!(row.p > MAX)) api.toast('Added. Your filters are hiding it', api.undo);
    if (url) fill(id);
  });
  draw(true); resume(); reviews();
  return { refresh: () => { draw(); resume(); reviews(); } };
}
