package net.prototux.aare.auto

import android.content.Context
import net.prototux.aare.aap.PhoneIdentity
import java.io.File
import java.net.URL
import java.security.KeyFactory
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import java.security.spec.PKCS8EncodedKeySpec
import java.util.Base64

/**
 * What Android Auto takes a car for one by: a certificate that Google issued. This is the one that the free head units share (opencardev/aasdk, OpenAuto), made
 * out to JVC Kenwood in 2014 and good until 2045. Fetched once; neither it nor its key is in here. Blocks.
 */
internal fun headUnitIdentity(context: Context): PhoneIdentity {
    fun kept(name: String): String {
        val file = File(context.noBackupFilesDir, name)
        if (!file.exists()) {
            val came = File(context.noBackupFilesDir, "$name.part").apply { writeText(URL("$SOURCE/$name").readText()) }
            check(came.renameTo(file)) { "$name can't be kept" }
        }
        return file.readText()
    }
    val certificate = CertificateFactory.getInstance("X.509").generateCertificate(kept("headunit.crt").byteInputStream()) as X509Certificate
    val rsa = Base64.getMimeDecoder().decode(kept("headunit.key").lines().filterNot { it.startsWith("-----") }.joinToString(""))
    return PhoneIdentity(certificate, KeyFactory.getInstance("RSA").generatePrivate(PKCS8EncodedKeySpec(pkcs8(rsa))))
}

private const val SOURCE = "https://raw.githubusercontent.com/opencardev/aasdk/main/cert"

/** An RSA key as OpenSSL used to write it, in the wrapping that Java reads. */
private fun pkcs8(rsa: ByteArray): ByteArray {
    fun der(tag: Int, body: ByteArray) = byteArrayOf(tag.toByte(), 0x82.toByte(), (body.size shr 8).toByte(), body.size.toByte()) + body
    val version = byteArrayOf(2, 1, 0)
    val isRsa = byteArrayOf(0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86.toByte(), 0x48, 0x86.toByte(), 0xf7.toByte(), 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00)
    return der(0x30, version + isRsa + der(0x04, rsa))
}
