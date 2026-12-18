package spike.jambo.probe;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.text.Layout;
import android.util.Log;
import android.util.TypedValue;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

/**
 * D-4 on Android's own text stack: the glyph-sheet lines and the Phase 3 styles with tight
 * line heights, in Literata 3.103 and Inter 4.1 as bundled font resources. After layout it
 * logs, for each styled box, how far ink reaches past the TextView's bounds (which Android
 * clips). Sample lines are ordinary words and pangrams, not Scripture.
 */
final class FontSheet {
    private FontSheet() {}

    static final int PAGE = Color.rgb(0xFF, 0xFC, 0xF6), INK = Color.rgb(0x2A, 0x23, 0x31),
            QUIET = Color.rgb(0x85, 0x7B, 0x90), BOX = Color.rgb(0xDF, 0xCF, 0xF7);
    static final String NNBSP = " ", NBH = "‑";

    static View build(Context c, boolean includePad) {
        Typeface litR = c.getResources().getFont(R.font.literata_regular);
        Typeface litI = c.getResources().getFont(R.font.literata_italic);
        Typeface litSB = c.getResources().getFont(R.font.literata_semibold);
        Typeface intR = c.getResources().getFont(R.font.inter_regular);
        Typeface intM = c.getResources().getFont(R.font.inter_medium);
        Typeface intSB = c.getResources().getFont(R.font.inter_semibold);

        LinearLayout col = new LinearLayout(c);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setBackgroundColor(PAGE);
        int pad = dp(c, 16);
        col.setPadding(pad, pad, pad, pad);

        float scale = c.getResources().getConfiguration().fontScale;
        col.addView(label(c, intSB, "fontScale " + scale + " · includeFontPadding " + includePad + " · Android " + android.os.Build.VERSION.RELEASE));

        String[][] lines = {
            {"English", "Make room for the Word. The quick brown fox jumps over the lazy dog, 0123456789.", ""},
            {"French", "Voix ambiguë d’un cœur qui, au zéphyr, préfère les jattes de kiwis.", ""},
            {"French spacing", "«" + NNBSP + "Bonjour" + NNBSP + "»" + NNBSP + "; Où" + NNBSP + "? Ça va" + NNBSP + "! L’été naïf — Œuvre, Ÿ, À, É, Ç, ÂÊÎÔÛ", ""},
            {"Swahili (sample words)", "Habari za asubuhi. Asante sana. Ng’ombe, Mungu, Biblia, Yesu.", ""},
            {"Kinyarwanda (sample words)", "Muraho. Murakoze cyane. Imana, Bibiliya, n’Imana, y’Imana.", ""},
            {"Typography", "¶ § † ‡ • · ‐ " + NBH + " — – … ‘ ’ “ ” ′ ″ non" + NBH + "breaking", ""},
            {"Small caps (smcp)", "The Lord", "smcp"},
            {"Tone marks (optional)", "á à â ǎ é è ê ě í ì î ǐ ó ò ô ǒ ú ù û ǔ", ""},
            {"Figures tnum lnum", "1 11 111 119 176", "tnum,lnum"},
            {"Figures onum", "1 11 111 119 176", "onum,pnum"},
        };
        for (String[] l : lines) {
            col.addView(label(c, intR, l[0]));
            TextView t = sample(c, litR, 19, 32, l[1], includePad, false);
            if (!l[2].isEmpty()) t.setFontFeatureSettings(l[2]);
            col.addView(t);
        }

        col.addView(label(c, intSB, "Phase 3 styles, box = view bounds"));
        Object[][] styles = {
            {"reader-italic 17/24", litI, 17, 24}, {"title-22 22/28", litSB, 22, 28}, {"title-28 28/36", litSB, 28, 36},
            {"title-40 40/48", litSB, 40, 48}, {"ui-16 16/24", intR, 16, 24}, {"ui-14 14/20", intM, 14, 20},
            {"verse-number 11/11", intSB, 11, 11}, {"verse-number 11/14", intSB, 11, 14},
        };
        final List<TextView> boxes = new ArrayList<>();
        for (Object[] s : styles) {
            col.addView(label(c, intR, (String) s[0]));
            TextView t = sample(c, (Typeface) s[1], (Integer) s[2], (Integer) s[3], "ÂÊÎ Ÿ Ǎ É çgjpqy ‘Œ’ ÀÉ", includePad, true);
            t.setTag(s[0]);
            boxes.add(t);
            col.addView(t);
        }
        col.post(() -> {
            for (TextView t : boxes) Log.i(MainActivity.TAG, "CLIP " + measure(c, t) + " fontScale=" + scale + " pad=" + includePad);
        });
        ScrollView sv = new ScrollView(c);
        sv.setBackgroundColor(PAGE);
        sv.addView(col);
        return sv;
    }

    /** How far the ink of the first and last line reaches past the view's top and bottom, in dp. */
    static String measure(Context c, TextView t) {
        Layout l = t.getLayout();
        if (l == null) return t.getTag() + " no-layout";
        CharSequence s = t.getText();
        Rect r = new Rect();
        int first = 0, last = l.getLineCount() - 1;
        t.getPaint().getTextBounds(s.toString(), l.getLineStart(first), l.getLineEnd(first), r);
        float topInk = t.getTotalPaddingTop() + l.getLineBaseline(first) + r.top;
        t.getPaint().getTextBounds(s.toString(), l.getLineStart(last), l.getLineEnd(last), r);
        float bottomInk = t.getTotalPaddingTop() + l.getLineBaseline(last) + r.bottom;
        float d = c.getResources().getDisplayMetrics().density;
        return t.getTag() + " lines=" + l.getLineCount() + " heightDp=" + fmt(t.getHeight() / d)
                + " overTopDp=" + fmt(-topInk / d) + " overBottomDp=" + fmt((bottomInk - t.getHeight()) / d);
    }

    static String fmt(float f) { return String.format(java.util.Locale.ROOT, "%.2f", f); }

    static TextView sample(Context c, Typeface tf, int sp, int lhSp, String text, boolean pad, boolean box) {
        TextView t = new TextView(c);
        t.setTypeface(tf);
        t.setTextColor(INK);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setLineHeight(TypedValue.COMPLEX_UNIT_SP, lhSp);
        t.setIncludeFontPadding(pad);
        t.setText(text);
        if (box) t.setBackgroundColor(BOX);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(dp(c, 44), 0, 0, dp(c, 6));
        t.setLayoutParams(lp);
        return t;
    }

    static TextView label(Context c, Typeface tf, String s) {
        TextView t = new TextView(c);
        t.setTypeface(tf);
        t.setTextColor(QUIET);
        t.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 10);
        t.setText(s);
        t.setPadding(0, dp(c, 6), 0, 0);
        return t;
    }

    static int dp(Context c, int v) { return Math.round(v * c.getResources().getDisplayMetrics().density); }
}
