package app.webfabrik.yonetim;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

/**
 * Fotoğraftaki yazıyı telefonun içinde okur. Okuma modeli uygulamanın içindedir, internet gerekmez.
 * Fotoğraf yalnız bellekte işlenir: dosyaya yazılmaz, hiçbir yere gönderilmez.
 */
@CapacitorPlugin(name = "YaziOku")
public class YaziOkuPlugin extends Plugin {
    private TextRecognizer recognizer;

    @Override
    protected void handleOnDestroy() {
        if (recognizer != null) recognizer.close();
        recognizer = null;
    }

    /** data: base64 resim. Sonuç: { lines: [{ text, x, y, w, h, angle }] } */
    @PluginMethod
    public void oku(PluginCall call) {
        String data = call.getString("data");
        if (data == null) { call.reject("resim yok"); return; }
        final Bitmap bitmap;
        try {
            byte[] raw = Base64.decode(data, Base64.DEFAULT);
            bitmap = BitmapFactory.decodeByteArray(raw, 0, raw.length);
        } catch (IllegalArgumentException | OutOfMemoryError e) { call.reject("resim açılamadı"); return; }
        if (bitmap == null) { call.reject("resim açılamadı"); return; }
        if (recognizer == null) recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        recognizer.process(InputImage.fromBitmap(bitmap, 0))
            .addOnSuccessListener(text -> call.resolve(result(text)))
            .addOnFailureListener(e -> call.reject("yazı okunamadı"))
            .addOnCompleteListener(t -> bitmap.recycle());
    }

    private static JSObject result(Text text) {
        JSArray lines = new JSArray();
        for (Text.TextBlock block : text.getTextBlocks()) {
            for (Text.Line line : block.getLines()) {
                Rect r = line.getBoundingBox();
                if (r == null) continue;
                JSObject o = new JSObject();
                o.put("text", line.getText());
                o.put("x", r.left);
                o.put("y", r.top);
                o.put("w", r.width());
                o.put("h", r.height());
                o.put("angle", (double) line.getAngle());
                lines.put(o);
            }
        }
        JSObject res = new JSObject();
        res.put("lines", lines);
        return res;
    }
}
