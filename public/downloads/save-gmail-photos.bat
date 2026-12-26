@echo off
title Save Gmail Photos
setlocal
set "SELF=%~f0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:SELF); Invoke-Expression $t.Substring($t.LastIndexOf('#PS'+'START#'))"
echo.
pause
exit /b
#PSSTART#
# Copies photos and videos out of a Google Takeout mail export.
# Reads takeout .zip or .mbox files. Never changes or deletes them. Uses no network.
$ErrorActionPreference = 'Stop'
$src = @'
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

public class PhotoSaver {
    public int Messages, Saved, Small, Duplicates, Failed;
    public List<string> Problems = new List<string>();
    string outDir, smallDir;
    HashSet<string> seen = new HashSet<string>();
    HashSet<string> bounds = new HashSet<string>();
    static readonly Encoding L1 = Encoding.GetEncoding(28591);
    static readonly Regex Sep = new Regex(@"^From \S+ +(Mon|Tue|Wed|Thu|Fri|Sat|Sun) ");
    const string Exts = "|.jpg|.jpeg|.jpe|.png|.gif|.bmp|.tif|.tiff|.heic|.heif|.webp|.dng|.cr2|.nef|.arw|.mp4|.mov|.avi|.3gp|.3g2|.m4v|.mpg|.mpeg|.wmv|.mkv|.webm|";

    public PhotoSaver(string dir) {
        outDir = dir;
        smallDir = Path.Combine(dir, "Small images (logos and icons)");
        Directory.CreateDirectory(outDir);
        // Hash what an earlier run saved, so running twice adds nothing.
        foreach (string f in Directory.GetFiles(outDir, "*", SearchOption.AllDirectories))
            using (FileStream s = File.OpenRead(f)) using (SHA256 h = SHA256.Create())
                seen.Add(BitConverter.ToString(h.ComputeHash(s)));
    }

    public void Process(Stream stream) {
        StreamReader r = new StreamReader(stream, L1, false, 1 << 20);
        List<string> head = new List<string>();
        StringBuilder data = null;
        bool inHead = false, top = false;
        string name = null, enc = "", subject = "";
        DateTime date = DateTime.MinValue;
        string line;
        while ((line = r.ReadLine()) != null) {
            if (line.StartsWith("From ", StringComparison.Ordinal) && Sep.IsMatch(line)) {
                Finish(data, enc, name, date, subject); data = null;
                bounds.Clear(); head.Clear(); inHead = true; top = true;
                date = DateTime.MinValue; subject = "";
                Messages++;
                if (Messages % 1000 == 0)
                    Console.WriteLine("  " + Messages + " emails read, " + Saved + " photos and videos saved...");
                continue;
            }
            if (line.StartsWith("--", StringComparison.Ordinal) && bounds.Count > 0) {
                string b = line.TrimEnd();
                bool end = !bounds.Contains(b) && b.EndsWith("--") && bounds.Contains(b.Substring(0, b.Length - 2));
                if (end || bounds.Contains(b)) {
                    Finish(data, enc, name, date, subject); data = null;
                    head.Clear(); inHead = !end; top = false;
                    continue;
                }
            }
            if (inHead) {
                if (line.Length > 0) {
                    if ((line[0] == ' ' || line[0] == '\t') && head.Count > 0) head[head.Count - 1] += " " + line.Trim();
                    else head.Add(line);
                    continue;
                }
                if (head.Count == 0) { if (!top) inHead = false; continue; }
                inHead = false;
                string ct = Get(head, "Content-Type"), cd = Get(head, "Content-Disposition");
                if (top) {
                    date = ParseDate(Get(head, "Date"));
                    subject = Words(Get(head, "Subject"));
                }
                string type = ct.Split(';')[0].Trim().ToLowerInvariant();
                if (type.StartsWith("multipart/")) {
                    string bd = Param(ct, "boundary");
                    if (bd != null) bounds.Add("--" + bd.TrimEnd());
                }
                enc = Get(head, "Content-Transfer-Encoding").Trim().ToLowerInvariant();
                if (type == "message/rfc822" && enc != "base64") { head.Clear(); inHead = true; top = false; continue; }
                name = Param(cd, "filename");
                if (name == null) name = Param(ct, "name");
                string ext = ExtOf(name);
                bool known = ext != "" && Exts.Contains("|" + ext + "|");
                bool media = (type.StartsWith("image/") && type != "image/svg+xml") || type.StartsWith("video/");
                if (media || known) {
                    if (string.IsNullOrEmpty(name)) name = "photo";
                    if (!known) name += TypeExt(type);
                    data = new StringBuilder();
                }
                head.Clear();
                continue;
            }
            if (data != null) {
                data.Append(line);
                if (enc != "base64") data.Append("\r\n");
            }
        }
        Finish(data, enc, name, date, subject);
    }

    void Finish(StringBuilder data, string enc, string name, DateTime date, string subject) {
        if (data == null) return;
        try {
            byte[] b;
            if (enc == "base64") b = Convert.FromBase64String(data.ToString());
            else if (enc == "quoted-printable") b = Quoted(data.ToString());
            else b = L1.GetBytes(data.ToString());
            if (b.Length == 0) throw new Exception("the attachment is empty");
            string key;
            using (SHA256 h = SHA256.Create()) key = BitConverter.ToString(h.ComputeHash(b));
            if (seen.Contains(key)) { Duplicates++; return; }
            bool small = b.Length < 15000;
            string dir = small ? smallDir : outDir;
            if (date > DateTime.MinValue) dir = small ? dir : Path.Combine(dir, date.ToString("yyyy", CultureInfo.InvariantCulture));
            else if (!small) dir = Path.Combine(dir, "Unknown date");
            Directory.CreateDirectory(dir);
            string path = Unique(dir, Clean(name, date));
            File.WriteAllBytes(path, b);
            if (date.Year > 1980) File.SetLastWriteTime(path, date);
            seen.Add(key);
            if (small) Small++; else Saved++;
        } catch (IOException) { throw; }
        catch (UnauthorizedAccessException) { throw; }
        catch (Exception e) {
            Failed++;
            Problems.Add(name + " | email: " + subject + " | " + (date > DateTime.MinValue ? date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : "no date") + " | " + e.Message);
        }
    }

    static string Clean(string name, DateTime date) {
        StringBuilder sb = new StringBuilder();
        foreach (char c in name) sb.Append(c < 32 || "<>:\"/\\|?*".IndexOf(c) >= 0 ? '_' : c);
        string n = sb.ToString().Trim(' ', '.');
        string ext = ExtOf(n), stem = n.Substring(0, n.Length - ext.Length).TrimEnd(' ', '.');
        if (stem.Length > 80) stem = stem.Substring(0, 80);
        string d = date > DateTime.MinValue ? date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : "undated";
        return d + " " + stem + ext;
    }

    static string Unique(string dir, string file) {
        string p = Path.Combine(dir, file), ext = ExtOf(file), stem = file.Substring(0, file.Length - ext.Length);
        for (int i = 2; File.Exists(p); i++) p = Path.Combine(dir, stem + " (" + i + ")" + ext);
        return p;
    }

    static string ExtOf(string n) {
        if (n == null) return "";
        int i = n.LastIndexOf('.');
        if (i < 0 || n.Length - i > 6) return "";
        return n.Substring(i).Trim().ToLowerInvariant();
    }

    static string TypeExt(string t) {
        if (t == "image/jpeg" || t == "image/jpg" || t == "image/pjpeg") return ".jpg";
        if (t == "video/quicktime") return ".mov";
        if (t == "video/3gpp") return ".3gp";
        if (t.StartsWith("image/") || t.StartsWith("video/")) {
            string s = Regex.Replace(t.Substring(6), "^x-|[^a-z0-9]", "");
            return s.Length > 0 && s.Length < 6 ? "." + s : ".jpg";
        }
        return ".jpg";
    }

    static string Get(List<string> head, string key) {
        foreach (string h in head)
            if (h.StartsWith(key + ":", StringComparison.OrdinalIgnoreCase)) return h.Substring(key.Length + 1).Trim();
        return "";
    }

    static string Param(string v, string key) {
        Match m = Regex.Match(v, @"(?:^|;)\s*" + key + "\\s*=\\s*(?:\"((?:[^\"\\\\]|\\\\.)*)\"|([^;\\s]+))", RegexOptions.IgnoreCase);
        if (m.Success) return Words(m.Groups[1].Success ? Regex.Replace(m.Groups[1].Value, @"\\(.)", "$1") : m.Groups[2].Value);
        // RFC 2231: filename*=UTF-8''My%20photo.jpg, or split as filename*0*=, filename*1*=
        StringBuilder sb = new StringBuilder();
        foreach (Match p in Regex.Matches(v, @"(?:^|;)\s*" + key + "\\*(?:\\d+\\*?)?\\s*=\\s*(?:\"([^\"]*)\"|([^;\\s]+))", RegexOptions.IgnoreCase))
            sb.Append(p.Groups[1].Success ? p.Groups[1].Value : p.Groups[2].Value);
        if (sb.Length == 0) return null;
        string s = Regex.Replace(sb.ToString(), "^[^']*'[^']*'", "");
        try { return Uri.UnescapeDataString(s); } catch (Exception) { return s; }
    }

    static string Words(string s) {
        s = Regex.Replace(s, @"\?=\s+=\?", "?==?");
        return Regex.Replace(s, @"=\?([^?]+)\?([bBqQ])\?([^?]*)\?=", delegate(Match m) {
            try {
                byte[] b = m.Groups[2].Value.ToUpperInvariant() == "B" ? Convert.FromBase64String(m.Groups[3].Value)
                    : Quoted(m.Groups[3].Value.Replace('_', ' '));
                return Encoding.GetEncoding(m.Groups[1].Value).GetString(b);
            } catch (Exception) { return m.Value; }
        });
    }

    static byte[] Quoted(string s) {
        s = Regex.Replace(s, @"=[ \t]*\r\n", "");
        return L1.GetBytes(Regex.Replace(s, "=([0-9A-Fa-f]{2})", delegate(Match m) {
            return ((char)Convert.ToInt32(m.Groups[1].Value, 16)).ToString();
        }));
    }

    static DateTime ParseDate(string s) {
        s = Regex.Replace(s, @"\([^)]*\)", "").Trim();
        Match m = Regex.Match(s, @"(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?");
        if (!m.Success) return DateTime.MinValue;
        DateTime d;
        string t = m.Groups[1].Value + " " + m.Groups[2].Value + " " + m.Groups[3].Value + " " +
            (m.Groups[4].Success ? m.Groups[4].Value + ":" + m.Groups[5].Value : "0:00");
        return DateTime.TryParseExact(t, "d MMM yyyy H:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out d) ? d : DateTime.MinValue;
    }
}
'@

try {
    Add-Type -TypeDefinition $src
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    Write-Host ''
    Write-Host 'SAVE GMAIL PHOTOS'
    Write-Host 'This copies photos and videos out of your Google Takeout download.'
    Write-Host 'It does not change your Gmail or the download.'
    Write-Host ''
    $here = Split-Path -Parent $env:SELF
    $places = @($here, (Join-Path $env:USERPROFILE 'Downloads')) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -Unique
    $files = @($places | ForEach-Object {
        Get-ChildItem -LiteralPath $_ -File | Where-Object { $_.Name -like 'takeout*.zip' -or $_.Extension -eq '.mbox' }
        $t = Join-Path $_ 'Takeout'
        if (Test-Path -LiteralPath $t) { Get-ChildItem -LiteralPath $t -Recurse -File | Where-Object { $_.Extension -eq '.mbox' } }
    } | Sort-Object FullName -Unique)
    if ($files.Count -eq 0) {
        Write-Host 'No Google Takeout file found.' -ForegroundColor Yellow
        Write-Host 'Put the takeout .zip file in your Downloads folder, then open this again.'
        return
    }
    $out = Join-Path ([Environment]::GetFolderPath('MyPictures')) 'Gmail Photos'
    $saver = New-Object PhotoSaver $out
    $mail = 0; $bad = 0
    foreach ($f in $files) {
        Write-Host ('Reading ' + $f.Name + ' (this can take a while)')
        $zip = $null; $s = $null
        try {
            if ($f.Extension -eq '.zip') {
                $zip = [IO.Compression.ZipFile]::OpenRead($f.FullName)
                foreach ($e in $zip.Entries) {
                    if ($e.FullName -like '*.mbox') { $mail++; $s = $e.Open(); $saver.Process($s); $s.Dispose() }
                }
            } else { $mail++; $s = [IO.File]::OpenRead($f.FullName); $saver.Process($s) }
        } catch {
            $bad++
            Write-Host ('PROBLEM with ' + $f.Name + ': ' + $_.Exception.Message) -ForegroundColor Red
        } finally { if ($s) { $s.Dispose() }; if ($zip) { $zip.Dispose() } }
    }
    Write-Host ''
    Write-Host ('Emails read:               ' + $saver.Messages)
    Write-Host ('Photos and videos saved:   ' + $saver.Saved)
    Write-Host ('Small images set aside:    ' + $saver.Small)
    Write-Host ('Repeat copies skipped:     ' + $saver.Duplicates)
    Write-Host ('Could not be read:         ' + $saver.Failed)
    if ($saver.Failed -gt 0) {
        $log = Join-Path $out 'Could not be read.txt'
        [IO.File]::WriteAllLines($log, $saver.Problems)
        Write-Host ('The list is in: ' + $log)
    }
    Write-Host ''
    if ($mail -eq 0) { Write-Host 'No mail was found in the download. Choose Mail when you make the Takeout.' -ForegroundColor Yellow }
    elseif ($bad -gt 0 -or $saver.Failed -gt 0) { Write-Host 'NOT EVERYTHING WAS SAVED. Do not delete any email yet.' -ForegroundColor Red }
    else { Write-Host 'Done. Look through the folder before you delete any email.' -ForegroundColor Green }
    Write-Host ('Your photos are in: ' + $out)
    if ($env:OS -eq 'Windows_NT') { Start-Process explorer.exe ('"' + $out + '"') }
} catch {
    Write-Host ''
    Write-Host ('STOPPED: ' + $_.Exception.Message) -ForegroundColor Red
    Write-Host 'Nothing was deleted. Do not delete any email yet.'
}
