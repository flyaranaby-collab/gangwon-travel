package kr.gangwon.travelnote;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.content.ContentValues;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.GeolocationPermissions;
import android.content.pm.PackageManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.Iterator;
import java.util.regex.Pattern;
import java.security.MessageDigest;
import org.json.JSONObject;

/**
 * 강원, do! 앱.
 * 앱 안에 든 수첩(assets/index.html)을 보여 주고, 켤 때마다 GitHub의 최신 수첩이 있는지 확인해
 * 새 버전이면 내려받아 바꿔 보여 준다.
 *
 * 보안: 휴대폰 파일에 직접 접근하는 file:// 방식 대신, 안드로이드 권장 방식(WebViewAssetLoader)으로
 * https://appassets.androidplatform.net 주소 아래에서 앱 안 파일만 보여 준다.
 */
public class MainActivity extends Activity {
    // Pro 앱 화면 파일이 올라가는 곳(pro-test 브랜치). manifest.json 에 버전과 파일별 지문(sha256)이 있다.
    private static final String BASE = "https://raw.githubusercontent.com/flyaranaby-collab/gangwon-travel/pro-test/pro/app/";
    private static final Pattern SAFE_PATH = Pattern.compile("^[A-Za-z0-9_][A-Za-z0-9_./-]{0,200}$");
    private long startedAt;
    private static final String HOST = "https://appassets.androidplatform.net";
    // 휴대폰의 다른 앱으로 넘겨도 되는 링크 종류(지도·전화·카카오T 등). 그 밖의 형식은 열지 않는다.
    private static final Set<String> EXTERNAL = new HashSet<>(Arrays.asList(
            "http", "https", "tel", "mailto", "geo", "sms", "kakaot", "kakaomap", "nmap", "tmap", "market"));
    private WebView web;
    private WebViewAssetLoader loader;
    private ValueCallback<Uri[]> fileCallback;
    private static final int PICK_FILE = 41;
    private static final int REQ_LOC = 42;
    // '내 주변' 기능이 위치를 물을 때: 안드로이드 위치 권한을 받은 뒤 수첩 화면에 알려 준다
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#0A1324"));
        File www = wwwDir();
        if (!www.exists()) www.mkdirs();
        startedAt = System.currentTimeMillis();
        final WebViewAssetLoader.AssetsPathHandler assetH = new WebViewAssetLoader.AssetsPathHandler(this);
        final WebViewAssetLoader.InternalStoragePathHandler wwwH = new WebViewAssetLoader.InternalStoragePathHandler(this, www);
        // /www/ : 내려받은 새 파일이 있으면 그것을, 없으면 앱 안(assets)의 같은 파일을 준다
        loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", assetH)
                .addPathHandler("/www/", path -> {
                    WebResourceResponse r = wwwH.handle(path);
                    return (r != null && r.getData() != null) ? r : assetH.handle(path);
                })
                .build();

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // 내 코스·스탬프·후기 저장
        s.setAllowFileAccess(false);            // 휴대폰 파일 접근 차단
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSafeBrowsingEnabled(true);         // 구글 세이프 브라우징으로 위험한 주소 차단
        s.setGeolocationEnabled(true);          // '내 주변 1·4·10km'에서만 사용(수첩 화면이 요청할 때)
        s.setSupportMultipleWindows(false);
        // 휴대폰 '글자 크기' 설정을 따른다(어르신·저시력 사용자). 화면이 깨지지 않게 85~150% 사이로 맞춘다.
        int zoom = Math.round(getResources().getConfiguration().fontScale * 100);
        s.setTextZoom(Math.max(85, Math.min(150, zoom)));
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return loader.shouldInterceptRequest(req.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
                if (!EXTERNAL.contains(scheme)) return true;     // javascript:, file:, intent: 등은 막는다
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException e) {
                    if ("kakaot".equals(scheme)) {
                        openUrl("https://play.google.com/store/apps/details?id=com.kakao.taxi");
                    } else if ("tmap".equals(scheme)) {
                        openUrl("https://play.google.com/store/apps/details?id=com.skt.tmap.ku");
                    } else {
                        Toast.makeText(MainActivity.this, "이 링크를 열 앱이 없어요.", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });
        // 운영자 사진 등록(사진첩·카메라 선택 창)과 확인·입력 창을 쓸 수 있게 한다
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (origin == null || !origin.startsWith("https://appassets.androidplatform.net")) { callback.invoke(origin, false, false); return; }   // 끝에 / 가 붙어 오는 경우도 허용
                boolean fine = checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                boolean coarse = checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                if (fine || coarse) { callback.invoke(origin, true, false); return; }
                geoCallback = callback; geoOrigin = origin;
                requestPermissions(new String[]{ android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION }, REQ_LOC);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                try {
                    startActivityForResult(params.createIntent(), PICK_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    Toast.makeText(MainActivity.this, "사진을 고를 앱이 없어요.", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }
        });
        // 경비 엑셀·CSV 같은 파일을 휴대폰 '다운로드' 폴더에 저장한다(수첩 화면에서만 호출)
        web.addJavascriptInterface(new FileBridge(), "AndroidBridge");
        setContentView(web);
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(pageUrl());
        checkUpdate();
    }

    private void openUrl(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}
    }

    private File wwwDir() { return new File(getFilesDir(), "www"); }
    private File localPage() { return new File(wwwDir(), "index.html"); }
    private File localVersion() { return new File(wwwDir(), "version.txt"); }

    /** 내려받아 둔 최신 수첩이 앱에 든 것보다 새것이면 그걸, 아니면 앱에 든 수첩을 연다 */
    private String pageUrl() {
        if (readLocalVersion() > bundledVersion()) return HOST + "/www/index.html";
        return HOST + "/assets/index.html";
    }

    private long bundledVersion() {
        try (InputStream in = getAssets().open("version.txt")) {
            return parse(new String(readAll(in), StandardCharsets.UTF_8));
        } catch (Exception e) { return 0; }
    }

    private long readLocalVersion() {
        try (InputStream in = new java.io.FileInputStream(localVersion())) {
            return parse(new String(readAll(in), StandardCharsets.UTF_8));
        } catch (Exception e) { return 0; }
    }

    private static long parse(String s) {
        try { return Long.parseLong(s.trim()); } catch (Exception e) { return 0; }
    }

    private static byte[] readAll(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
            if (out.size() > 20_000_000) throw new java.io.IOException("too large");
        }
        return out.toByteArray();
    }

    private static byte[] get(String url) throws java.io.IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url + "?t=" + System.currentTimeMillis()).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(20000);
        c.setUseCaches(false);
        c.setInstanceFollowRedirects(false);
        try {
            if (c.getResponseCode() != 200) throw new java.io.IOException("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) { return readAll(in); }
        } finally { c.disconnect(); }
    }

    /**
     * 인터넷이 될 때 최신 화면이 있는지 확인(APK 재설치 없이 업데이트).
     * manifest.json 의 버전이 지금보다 새것이면, 앱 안 파일과 지문이 다른 파일만 내려받아 지문을 검사한 뒤
     * 한 번에 바꾼다(하나라도 실패하면 아무것도 바꾸지 않는다). 켠 직후면 바로, 아니면 다음에 열 때 반영한다.
     */
    private void checkUpdate() {
        new Thread(() -> {
            File stage = new File(getFilesDir(), "www.new");
            try {
                JSONObject remote = new JSONObject(new String(get(BASE + "manifest.json"), StandardCharsets.UTF_8));
                long rv = parse(remote.optString("v"));
                long current = Math.max(bundledVersion(), readLocalVersion());
                if (rv <= current) return;
                JSONObject rf = remote.getJSONObject("files");
                JSONObject bf = filesOf(readAssetJson("manifest.json"));
                JSONObject lf = readLocalVersion() > bundledVersion() ? filesOf(readFileJson(new File(wwwDir(), "manifest.json"))) : new JSONObject();
                deleteTree(stage);
                if (!stage.mkdirs()) throw new java.io.IOException("stage");
                Iterator<String> it = rf.keys();
                while (it.hasNext()) {
                    String path = it.next(), sha = rf.getString(path);
                    if (!SAFE_PATH.matcher(path).matches() || path.contains("..")) throw new java.io.IOException("path");
                    if (sha.equals(bf.optString(path))) continue;                  // 앱 안 파일 그대로 쓴다
                    File dst = new File(stage, path), old = new File(wwwDir(), path);
                    File parent = dst.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) throw new java.io.IOException("dir");
                    byte[] data = (sha.equals(lf.optString(path)) && old.isFile()) ? readFile(old) : get(BASE + Uri.encode(path, "/"));
                    if (!sha.equals(sha256(data))) throw new java.io.IOException("hash " + path);
                    writeFile(dst, data);
                }
                writeFile(new File(stage, "manifest.json"), remote.toString().getBytes(StandardCharsets.UTF_8));
                writeFile(new File(stage, "version.txt"), String.valueOf(rv).getBytes(StandardCharsets.UTF_8));
                File www = wwwDir(), prev = new File(getFilesDir(), "www.old");
                deleteTree(prev);
                if (www.exists() && !www.renameTo(prev)) throw new java.io.IOException("swap");
                if (!stage.renameTo(www)) { prev.renameTo(www); throw new java.io.IOException("swap2"); }
                deleteTree(prev);
                boolean now = System.currentTimeMillis() - startedAt < 15000;
                // 사용자가 이미 화면을 쓰고 있으면(가게·시장 화면을 열었거나 눌러 봤으면) 다시 읽지 않는다.
                // 다시 읽으면 보던 화면과 뒤로 가기 기록이 사라져 홈으로 돌아간다. 그때는 다음 실행에 반영한다.
                runOnUiThread(() -> {
                    if (!now) { Toast.makeText(this, "새 화면이 준비됐어요. 앱을 다시 열면 반영돼요.", Toast.LENGTH_LONG).show(); return; }
                    web.evaluateJavascript("(function(){try{return !!(window.gwIdle&&window.gwIdle())}catch(e){return false}})()", idle -> {
                        if ("true".equals(idle)) {
                            Toast.makeText(this, "최신 내용으로 업데이트했어요.", Toast.LENGTH_SHORT).show();
                            web.loadUrl(pageUrl());
                        } else {
                            Toast.makeText(this, "새 화면이 준비됐어요. 앱을 다시 열면 반영돼요.", Toast.LENGTH_LONG).show();
                        }
                    });
                });
            } catch (Exception e) {
                deleteTree(stage);
            }
        }).start();
    }

    private static JSONObject filesOf(JSONObject m) { JSONObject f = m == null ? null : m.optJSONObject("files"); return f == null ? new JSONObject() : f; }

    private JSONObject readAssetJson(String name) {
        try (InputStream in = getAssets().open(name)) { return new JSONObject(new String(readAll(in), StandardCharsets.UTF_8)); }
        catch (Exception e) { return new JSONObject(); }
    }

    private static JSONObject readFileJson(File f) {
        try { return new JSONObject(new String(readFile(f), StandardCharsets.UTF_8)); } catch (Exception e) { return new JSONObject(); }
    }

    private static byte[] readFile(File f) throws java.io.IOException {
        try (InputStream in = new java.io.FileInputStream(f)) { return readAll(in); }
    }

    private static void writeFile(File f, byte[] data) throws java.io.IOException {
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(data); }
    }

    private static String sha256(byte[] data) throws Exception {
        byte[] d = MessageDigest.getInstance("SHA-256").digest(data);
        StringBuilder sb = new StringBuilder();
        for (byte x : d) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    private static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        f.delete();
    }

    /** 수첩 화면이 만든 파일을 다운로드 폴더에 저장. 파일 이름은 안전한 글자만 남긴다. */
    private class FileBridge {
        @JavascriptInterface
        public boolean saveFile(String name, String mime, String base64) {
            try {
                String safe = name == null ? "gangwon.txt" : name.replaceAll("[\\\\/:*?\"<>|]", "_");
                if (safe.length() > 120) safe = safe.substring(safe.length() - 120);
                byte[] data = Base64.decode(base64, Base64.DEFAULT);
                if (data.length > 30_000_000) return false;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                    v.put(MediaStore.Downloads.MIME_TYPE, mime == null ? "application/octet-stream" : mime);
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return false;
                    try (OutputStream o = getContentResolver().openOutputStream(uri)) { if (o == null) return false; o.write(data); }
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir == null) return false;
                    if (!dir.exists()) dir.mkdirs();
                    try (FileOutputStream o = new FileOutputStream(new File(dir, safe))) { o.write(data); }
                }
                final String shown = safe;
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "다운로드 폴더에 저장했어요: " + shown, Toast.LENGTH_LONG).show());
                return true;
            } catch (Exception e) { return false; }
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode != REQ_LOC || geoCallback == null) return;
        boolean ok = false;
        for (int r : results) if (r == PackageManager.PERMISSION_GRANTED) ok = true;
        geoCallback.invoke(geoOrigin, ok, false);
        geoCallback = null;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_FILE || fileCallback == null) return;
        fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
        fileCallback = null;
    }

    // 앱을 완전히 끄지 않고 다시 열어도(백그라운드에서 돌아와도) 최신 수첩을 확인한다. 10분에 한 번만.
    private long lastCheck = 0;
    @Override
    protected void onResume() {
        super.onResume();
        long now = System.currentTimeMillis();
        if (lastCheck != 0 && now - lastCheck > 10 * 60 * 1000) checkUpdate();
        if (lastCheck == 0 || now - lastCheck > 10 * 60 * 1000) lastCheck = now;
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        // 화면 코드(window.gwBack)가 먼저: 가게·시장·검색 같은 화면이 열려 있으면 정확히 한 단계만 돌아간다.
        // (WebView 의 goBack 은 일부 기록을 건너뛸 수 있어서, 열린 화면은 JS 의 history.back 으로 되돌린다)
        web.evaluateJavascript("(function(){try{return !!(window.gwBack&&window.gwBack())}catch(e){return false}})()", handled -> {
            if (isFinishing() || "true".equals(handled)) return;
            if (web.canGoBack()) web.goBack();
            else MainActivity.super.onBackPressed();
        });
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.stopLoading(); web.destroy(); }
        super.onDestroy();
    }
}
