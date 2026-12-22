# LuxuryStay API. Build context is this folder (api/).
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src
COPY LuxuryStay.Api/LuxuryStay.Api.csproj LuxuryStay.Api/
RUN dotnet restore LuxuryStay.Api/LuxuryStay.Api.csproj
COPY LuxuryStay.Api/ LuxuryStay.Api/
RUN dotnet publish LuxuryStay.Api/LuxuryStay.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS final
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_HTTP_PORTS=8080 \
    DOTNET_NOLOGO=1
EXPOSE 8080
ENTRYPOINT ["dotnet", "LuxuryStay.Api.dll"]
