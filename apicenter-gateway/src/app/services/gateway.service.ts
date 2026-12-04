import { Injectable } from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
import { Observable } from "rxjs";
import { GatewayUpdateDTO, GatewayCreateDTO, GatewayResponseDTO, GatewayPaginaResponseDTO } from "../models/gateway.model";


@Injectable ({
    providedIn: 'root'
})
export class GatewayService {
    private apiUrl = 'http://localhost:4000/v1/gateways';
    constructor (private http: HttpClient) {}

    listar(page = 0, size = 8, tag?: string): Observable<GatewayPaginaResponseDTO> {
        let params = new HttpParams().set('page', page).set('size', size);
        if (tag) {
            params = params.set('tag', tag);
        }
        return this.http.get<GatewayPaginaResponseDTO>(this.apiUrl, { params })
    };

    buscarPorId(id: number): Observable<GatewayResponseDTO> {
        return this.http.get<GatewayResponseDTO>(`${this.apiUrl}/${id}`)
    };
    criar(gateway: GatewayCreateDTO): Observable<GatewayResponseDTO> {
        return this.http.post<GatewayResponseDTO>(this.apiUrl, gateway);

    };
    atualizar(id: number, gateway: GatewayUpdateDTO): Observable<GatewayResponseDTO>{
        return this.http.put<GatewayResponseDTO>(`${this.apiUrl}/${id}`, gateway);
    };

    deletar(id:number): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    };
    ativar(id:number): Observable<GatewayResponseDTO> {
        return this.http.patch<GatewayResponseDTO>(`${this.apiUrl}/${id}/ativar`, {})
    };

    desativar(id:number): Observable<GatewayResponseDTO> {
        return this.http.patch<GatewayResponseDTO>(`${this.apiUrl}/${id}/desativar`, {})
    };
}
