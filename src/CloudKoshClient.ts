import { hash } from "node:crypto";
import mime from "mime-types";
import FetchBuilder from "@web-atoms/fetch-builder";
import { Readable } from "node:stream";
import CryptoService from "./CryptoService.js";
import { createReadStream, openAsBlob } from "node:fs";
import { parse } from "node:path";
import TempFolder from "./TempFolder.js";
import { writeFile } from "node:fs/promises";

export default class CloudKoshClient {

    client: FetchBuilder;

    public static async connect({
        host,
        namespace,
        bucket,
        accessKey,
        secretAccessKey,
        secure = true,
    }) {
        const baseUrl = secure
            ? `https://${host}/v1/api/`
            : `http://${host}/v1/api/`;

        const c = new CloudKoshClient(baseUrl, namespace, bucket);
        await c.login(accessKey, secretAccessKey);
        return c;
    }

    constructor(
        public readonly baseUrl: string,
        public readonly namespace: string,
        public readonly bucket: string
    ) {

    }

    async download(path: string) {
        const r = await this.client
            .get(`files/${this.namespace}/${this.bucket}/${path}`)
            .asBlobResponse();

        return r.result;
    }

    async downloadFile(path: string, filePath: string) {
        const blob = await this.download(path);
        await writeFile(filePath, blob.stream());
    }

    async upload(path: string, body: Readable) {
        // create sha256

        // save as a temp file...
        using folder = await TempFolder.create();

        const file = await folder.createTempFile();

        await file.writeAll(body);

        return await this.uploadFile(path, file.filePath);

    }

    async uploadFile(path: string, filePath: string) {

        // const { size } = statSync(filePath);

        const sha256Base64 = await CryptoService.instance.hashBuffer(createReadStream(filePath));

        const { base } = parse(path);

        

        const blob = await openAsBlob(filePath, { type: mime.lookup(base) || "application/octet-stream" });

        // break file into smaller slices of 256mb
        await this.client
            .post(`files/${this.namespace}/${this.bucket}/${path}`)
            .form("sha256Base64", sha256Base64)
            .form("file" , blob, "file.dat")
            .asJson();
        
    }

    // private async uploadBlock(path, body: Readable) {
    // }

    private async login(key: any, secretAccessKey: any) {
        const client = FetchBuilder.url(this.baseUrl);
        const nonce = await client.get("auth/nonce")
            .log(console.log)
            .asText();
        const sha256Base64 = hash("sha256", nonce + secretAccessKey, "base64"); 
        const { authorization } = await client.post("auth/login")
            .jsonBody({ key, nonce , sha256Base64 })
            .log(console.log)
            .asJson<{ authorization }>();
        this.client = client.header("Authorization", `Bearer ${authorization}`);
    }
    
}