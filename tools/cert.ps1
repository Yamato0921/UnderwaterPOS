using namespace System.Security.Cryptography
using namespace System.Security.Cryptography.X509Certificates
param([string]$Address,[string]$Folder)
$ErrorActionPreference='Stop'
$ip=[Net.IPAddress]::Parse($Address)
$rootKey=[RSA]::Create(2048)
$key=[RSA]::Create(2048)
try {
 $from=[DateTimeOffset]::UtcNow.AddMinutes(-10)
 $root=[CertificateRequest]::new('CN=Underwater POS local '+[Guid]::NewGuid().ToString('N').Substring(0,8),$rootKey,[HashAlgorithmName]::SHA256,[RSASignaturePadding]::Pkcs1)
 $root.CertificateExtensions.Add([X509BasicConstraintsExtension]::new($true,$true,0,$true))
 $root.CertificateExtensions.Add([X509KeyUsageExtension]::new([X509KeyUsageFlags]::KeyCertSign,$true))
 $root.CertificateExtensions.Add([X509SubjectKeyIdentifierExtension]::new($root.PublicKey,$false))
 $issuer=$root.CreateSelfSigned($from,$from.AddDays(180))
 $request=[CertificateRequest]::new("CN=$Address",$key,[HashAlgorithmName]::SHA256,[RSASignaturePadding]::Pkcs1)
 $san=[SubjectAlternativeNameBuilder]::new()
 $san.AddIpAddress($ip)
 $request.CertificateExtensions.Add($san.Build())
 $request.CertificateExtensions.Add([X509BasicConstraintsExtension]::new($false,$false,0,$true))
 $request.CertificateExtensions.Add([X509KeyUsageExtension]::new([X509KeyUsageFlags]::DigitalSignature -bor [X509KeyUsageFlags]::KeyEncipherment,$true))
 $oids=[OidCollection]::new()
 [void]$oids.Add([Oid]::new('1.3.6.1.5.5.7.3.1'))
 $request.CertificateExtensions.Add([X509EnhancedKeyUsageExtension]::new($oids,$false))
 $leaf=$request.Create($issuer,$from,$from.AddDays(179),[Guid]::NewGuid().ToByteArray())
 $pair=[RSACertificateExtensions]::CopyWithPrivateKey($leaf,$key)
 [IO.File]::WriteAllBytes((Join-Path $Folder 'Underwater.crt'),$issuer.Export([X509ContentType]::Cert))
 [IO.File]::WriteAllBytes((Join-Path $Folder 'servidor.pfx'),$pair.Export([X509ContentType]::Pfx,''))
} finally {
 if($pair){$pair.Dispose()}
 if($issuer){$issuer.Dispose()}
 $rootKey.Dispose()
 $key.Dispose()
}
